export type ActivityPhase =
  | "connecting"
  | "waiting"
  | "thinking"
  | "streaming"
  | "retrying"
  | "done"
  | "error";

export interface ActivityEvent {
  /** Milliseconds since the job started. */
  at: number;
  kind: "info" | "warn" | "error" | "ok";
  label: string;
}

export interface ActivityState {
  phase: ActivityPhase;
  provider: string;
  model: string;
  modelId: string;
  host?: string;
  attempt: number;
  maxAttempts: number;
  httpStatus?: number;
  connectMs?: number;
  ttftMs?: number;
  firstTextMs?: number;
  inputTokens: number;
  outputChars: number;
  outputTokens?: number;
  thoughtChars: number;
  thoughtTokens?: number;
  thoughtText: string;
  keepAlives: number;
  note?: string;
  events: ActivityEvent[];
  since: number;
  finishedAt?: number;
}

const MAX_EVENTS = 30;
const MAX_THOUGHT_CHARS = 4000;

/** Keeps only the tail of streamed reasoning text to avoid unbounded memory growth. */
export function appendThought(prev: string, chunk: string): string {
  const next = prev + chunk;
  return next.length > MAX_THOUGHT_CHARS ? "…" + next.slice(-(MAX_THOUGHT_CHARS - 1)) : next;
}

export function createActivity(init: {
  provider: string;
  model: string;
  modelId: string;
  inputTokens: number;
  since: number;
  maxAttempts?: number;
  note?: string;
}): ActivityState {
  return {
    phase: "connecting",
    provider: init.provider,
    model: init.model,
    modelId: init.modelId,
    attempt: 1,
    maxAttempts: init.maxAttempts ?? 1,
    inputTokens: init.inputTokens,
    outputChars: 0,
    thoughtChars: 0,
    thoughtText: "",
    keepAlives: 0,
    note: init.note,
    events: [
      {
        at: 0,
        kind: "info",
        label: init.note ?? `Sending request to ${init.provider} (${init.model})`,
      },
    ],
    since: init.since,
  };
}

export function pushEvent(state: ActivityState, event: Omit<ActivityEvent, "at">): ActivityState {
  const at = Math.max(0, Date.now() - state.since);
  const events = [...state.events, { ...event, at }].slice(-MAX_EVENTS);
  return { ...state, events };
}

export function formatOffset(ms: number): string {
  if (ms < 1000) return `${(ms / 1000).toFixed(1)}s`;
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  const m = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  return `${m}m ${String(rem).padStart(2, "0")}s`;
}

/** Real-time output rate in approximate tokens/sec while streaming or after completion. */
export function tokensPerSec(a: ActivityState, now = Date.now()): number | null {
  const start = a.firstTextMs ?? a.ttftMs;
  if (start === undefined) return null;
  const elapsedSec = ((a.finishedAt ?? now) - (a.since + start)) / 1000;
  if (elapsedSec < 0.25) return null;
  const out = a.outputTokens ?? Math.ceil(a.outputChars / 4);
  if (out < 4) return null;
  return out / elapsedSec;
}

/** In-memory archive of recent completed message activities so users can inspect them without bloating localStorage. */
const history = new Map<string, ActivityState>();
const MAX_HISTORY = 80;

export function saveActivity(key: string | number, state: ActivityState) {
  const k = String(key);
  history.set(k, { ...state, finishedAt: state.finishedAt ?? Date.now() });
  if (history.size > MAX_HISTORY) {
    const oldest = history.keys().next().value;
    if (oldest !== undefined) history.delete(oldest);
  }
}

export function getActivity(key?: string | number): ActivityState | undefined {
  return key === undefined ? undefined : history.get(String(key));
}

const preconnected = new Set<string>();

/** Deduplicated DNS+TLS preconnect helper for API origins. */
export function preconnectProvider(baseUrl: string) {
  try {
    const origin = new URL(baseUrl).origin;
    if (preconnected.has(origin)) return;
    preconnected.add(origin);
    const link = document.createElement("link");
    link.rel = "preconnect";
    link.href = origin;
    link.crossOrigin = "anonymous";
    document.head.append(link);
  } catch {
    /* invalid URL */
  }
}
