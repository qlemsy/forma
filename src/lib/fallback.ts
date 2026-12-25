import { callModel, type Msg, type Result } from "./api";
import { allModels, PROVIDERS, type Model } from "./models";
import { customModelsStore, keysStore, type Project } from "./store";

const BUSY = [404, 429, 500, 502, 503, 504, 529];
const COOLDOWN = 2 * 60_000;
const TRIES = 5;
const busyUntil = new Map<string, number>();

const isBusy = (e: unknown) =>
  BUSY.includes((e as { status?: number }).status ?? 0) || /overloaded|high demand|unavailable|empty response/i.test((e as Error).message);

/** Never picks a model that costs more than the chosen one. */
function backups(chosen: Model, msgs: Msg[]) {
  const keys = keysStore.get();
  const pdf = msgs.some((m) => m.files?.some((f) => f.kind === "pdf" && f.data));
  return allModels(customModelsStore.get())
    .filter(
      (m) =>
        m.id !== chosen.id &&
        keys[m.provider] &&
        !m.custom &&
        !m.tags.includes("tiny") &&
        (m.free || (!chosen.free && m.priceIn <= chosen.priceIn && m.priceOut <= chosen.priceOut)) &&
        (!pdf || ["anthropic", "openai", "google", "openrouter"].includes(m.provider)),
    )
    .sort((a, b) => Number(b.provider === chosen.provider) - Number(a.provider === chosen.provider));
}

/** callModel that quietly moves on to another model while the chosen one is busy. */
export async function callWithFallback(
  chosen: Model,
  msgs: Msg[],
  signal: AbortSignal,
  onText: (full: string) => void,
  project?: Project,
): Promise<Result & { model: Model }> {
  const all = [chosen, ...backups(chosen, msgs)];
  const rested = all.filter((m) => (busyUntil.get(m.id) ?? 0) <= Date.now());
  const queue = (rested.length ? rested : all).slice(0, TRIES);
  let first: unknown;
  for (const model of queue) {
    const provider = PROVIDERS[model.provider];
    let received = false;
    try {
      const res = await callModel(
        model,
        provider,
        keysStore.get()[provider.id],
        msgs,
        signal,
        (full) => {
          received = true;
          onText(full);
        },
        project,
      );
      return { ...res, model };
    } catch (e) {
      // A half written reply is kept as it is, and a billed attempt is never repeated silently.
      if (signal.aborted || received || (e as { usage?: Result }).usage?.output || !isBusy(e)) throw Object.assign(e as object, { model });
      busyUntil.set(model.id, Date.now() + COOLDOWN);
      first ??= e;
    }
  }
  throw first;
}
