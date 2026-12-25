import { callModel, type ApiEvent, type Msg, type Result } from "./api";
import { allModels, PROVIDERS, type Model } from "./models";
import { hasProviderAccess } from "./proxy";
import { customModelsStore, keysStore, type Project } from "./store";

const BUSY = [404, 429, 500, 502, 503, 504, 529];
const COOLDOWN = 2 * 60_000;
const NOT_FOUND_COOLDOWN = 10 * 60_000;
const TRIES = 4;
const busyUntil = new Map<string, number>();
/** Rolling EMA of time-to-first-byte/text per model, used to prefer faster healthy backups. */
const latencyMs = new Map<string, number>();

const recordLatency = (modelId: string, ms: number) => {
  const prev = latencyMs.get(modelId);
  latencyMs.set(modelId, prev === undefined ? ms : prev * 0.6 + ms * 0.4);
};

const isBusy = (e: unknown) => {
  const err = e as { status?: number; timedOut?: boolean; message?: string };
  return (
    Boolean(err.timedOut) ||
    BUSY.includes(err.status ?? 0) ||
    /overloaded|high demand|unavailable|empty response|timed out|stalled|no response from server/i.test(err.message ?? "")
  );
};

function shortReason(e: unknown): string {
  const err = e as { status?: number; timedOut?: boolean; message?: string };
  if (err.timedOut) return err.message || "timeout";
  if (err.status === 429) return "HTTP 429 (rate limit)";
  if (err.status === 404) return "HTTP 404 (not available)";
  if (err.status) return `HTTP ${err.status}`;
  return (err.message ?? "error").slice(0, 80);
}

/** Never picks a model that costs more than the chosen one. Prefers faster healthy backups. */
function backups(chosen: Model, msgs: Msg[]) {
  const keys = keysStore.get();
  const pdf = msgs.some((m) => m.files?.some((f) => f.kind === "pdf" && f.data));
  return allModels(customModelsStore.get())
    .filter(
      (m) =>
        m.id !== chosen.id &&
        hasProviderAccess(m.provider, keys) &&
        !m.custom &&
        !m.tags.includes("tiny") &&
        (m.free || (!chosen.free && m.priceIn <= chosen.priceIn && m.priceOut <= chosen.priceOut)) &&
        (!pdf || ["anthropic", "openai", "google", "openrouter"].includes(m.provider)),
    )
    .sort((a, b) => {
      const la = latencyMs.get(a.id);
      const lb = latencyMs.get(b.id);
      if (la !== undefined && lb !== undefined) return la - lb;
      if (la !== undefined) return -1;
      if (lb !== undefined) return 1;
      return Number(b.provider === chosen.provider) - Number(a.provider === chosen.provider);
    });
}

export interface FallbackHooks {
  onEvent?: (e: ApiEvent) => void;
  onAttempt?: (info: { model: Model; providerName: string; attempt: number; maxAttempts: number; reason?: string; previousModel?: Model }) => void;
}

/** callModel that quickly moves on to another healthy model while the chosen one is busy or hanging. */
export async function callWithFallback(
  chosen: Model,
  msgs: Msg[],
  signal: AbortSignal,
  onText: (full: string) => void,
  project?: Project,
  hooks?: FallbackHooks,
): Promise<Result & { model: Model }> {
  const all = [chosen, ...backups(chosen, msgs)];
  const now = Date.now();
  const rested = all.filter((m) => (busyUntil.get(m.id) ?? 0) <= now);
  const queue = (rested.length ? rested : all).slice(0, TRIES);
  let first: unknown;
  let lastFailed: { model: Model; reason: string } | undefined;

  for (let idx = 0; idx < queue.length; idx++) {
    const model = queue[idx];
    const provider = PROVIDERS[model.provider];
    const attemptStart = Date.now();
    let received = false;
    let firstTokenRecorded = false;

    hooks?.onAttempt?.({
      model,
      providerName: provider.name,
      attempt: idx + 1,
      maxAttempts: queue.length,
      previousModel: lastFailed?.model,
      reason: lastFailed?.reason,
    });

    try {
      const res = await callModel(
        model,
        provider,
        keysStore.get()[provider.id] ?? "",
        msgs,
        signal,
        (full) => {
          received = true;
          onText(full);
        },
        project,
        undefined,
        {
          onEvent: (e) => {
            if (!firstTokenRecorded && (e.type === "text" || e.type === "thought")) {
              firstTokenRecorded = true;
              recordLatency(model.id, Date.now() - attemptStart);
            }
            hooks?.onEvent?.(e);
          },
        },
      );
      return { ...res, model };
    } catch (e) {
      // A half written reply is kept as it is, and a billed attempt is never repeated silently.
      if (signal.aborted || received || (e as { usage?: Result }).usage?.output || !isBusy(e)) {
        throw Object.assign(e as object, { model });
      }
      const err = e as { status?: number; retryAfterMs?: number };
      const cooldown =
        err.status === 404
          ? NOT_FOUND_COOLDOWN
          : err.retryAfterMs
            ? Math.min(Math.max(err.retryAfterMs, 10_000), 10 * 60_000)
            : COOLDOWN;
      busyUntil.set(model.id, Date.now() + cooldown);
      lastFailed = { model, reason: shortReason(e) };
      first ??= e;
    }
  }
  throw first;
}
