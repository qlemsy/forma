import { useSyncExternalStore } from "react";

export interface Store<T> {
  get: () => T;
  set: (v: T | ((p: T) => T)) => void;
  subscribe: (f: () => void) => () => void;
}

export function createStore<T>(key: string, init: T, storage: () => Storage = () => localStorage): Store<T> {
  let value = init;
  try {
    const raw = storage().getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed !== null && typeof parsed === typeof init && Array.isArray(parsed) === Array.isArray(init))
        value = (Array.isArray(init) ? parsed : { ...init, ...(parsed as object) }) as T;
    }
  } catch {
    value = init;
  }
  const subs = new Set<() => void>();
  return {
    get: () => value,
    set(v) {
      value = typeof v === "function" ? (v as (p: T) => T)(value) : v;
      try {
        storage().setItem(key, JSON.stringify(value, (k, v) => (k === "data" && typeof v === "string" ? undefined : v)));
      } catch {
        /* quota */
      }
      subs.forEach((f) => f());
    },
    subscribe(f) {
      subs.add(f);
      return () => subs.delete(f);
    },
  };
}

export function useStore<T>(s: Store<T>): T {
  return useSyncExternalStore(s.subscribe, s.get);
}

export interface ChatMsg {
  role: "user" | "assistant";
  content: string;
  ts: number;
  model?: string;
  error?: boolean;
  ms?: number;
  mesh?: boolean;
  usage?: Usage;
  files?: import("./files").Attachment[];
}
export interface Usage {
  input: number;
  output: number;
  cached: number;
  /** USD, or null when the model's price is unknown. */
  cost: number | null;
  /** Token counts were estimated because the reply did not finish. */
  estimated?: boolean;
  /** The cost is the amount the provider reported, not a list-price calculation. */
  charged?: boolean;
}
export interface Project {
  name: string;
  kind: "Game" | "Website" | "App" | "3D model" | "Other";
}
export interface Chat {
  project?: Project;
  id: string;
  title: string;
  updated: number;
  messages: ChatMsg[];
  /** Messages before this index are not sent to the model. */
  skip?: number;
  /** Sent in place of the skipped messages. */
  summary?: string;
}
export interface DayUsage {
  messages: number;
  input: number;
  output: number;
  cached: number;
  cost: number;
  saved: number;
}
export interface ModelUsage {
  day?: string;
  dayCalls?: number;
  calls: number;
  input: number;
  output: number;
  cost: number;
  saved: number;
}
export interface Settings {
  model: string;
  buildModel: string;
  gameModel: string;
  accent: string;
  delivery: "zip" | "code";
  theme: string;
  limit: number;
  /** The user's own instructions, added to every request. */
  rules: string;
  /** Max recent messages sent to the model (0 = send full history). */
  contextWindow: number;
}
export interface ProviderLimits {
  reqLimit?: number;
  reqRemaining?: number;
  tokLimit?: number;
  tokRemaining?: number;
  ts: number;
}

export const chatsStore = createStore<Chat[]>("forma.chats", []);
export const keysStore = createStore<Record<string, string>>("forma.keys", {});
export const usageStore = createStore<Record<string, DayUsage>>("forma.usage", {});
export const modelUsageStore = createStore<Record<string, ModelUsage>>("forma.modelUsage", {});
export const customModelsStore = createStore<import("./models").Model[]>("forma.customModels", []);
export const settingsStore = createStore<Settings>("forma.settings", {
  model: "google/gemini-3.8-flash",
  buildModel: "anthropic/claude-fable-5-2",
  gameModel: "openrouter/anthropic/claude-sonnet-5.6",
  accent: "#6aa84f",
  delivery: "zip",
  theme: "dark",
  limit: 0,
  rules: "",
  contextWindow: 8,
});
export const limitsStore = createStore<Record<string, ProviderLimits>>("forma.limits", {});

const noSession = { cost: 0, tokens: 0, requests: 0, unpriced: 0 };
export const sessionStore = createStore("forma.session", noSession, () => sessionStorage);
export const resetSession = () => sessionStore.set(noSession);

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function dayKey(d = new Date()) {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

export function recordUsage(
  modelId: string,
  r: { input: number; output: number; cached: number; cost: number | null; saved: number },
  limits?: Omit<ProviderLimits, "ts">,
) {
  if (limits) {
    const provider = modelId.split("/")[0];
    limitsStore.set((p) => ({ ...p, [provider]: { ...limits, ts: Date.now() } }));
  }
  sessionStore.set((s) => ({
    cost: s.cost + (r.cost ?? 0),
    tokens: s.tokens + r.input + r.output,
    requests: s.requests + 1,
    unpriced: s.unpriced + (r.cost === null ? 1 : 0),
  }));
  const k = dayKey();
  usageStore.set((p) => {
    const d = p[k] ?? { messages: 0, input: 0, output: 0, cached: 0, cost: 0, saved: 0 };
    return {
      ...p,
      [k]: {
        messages: d.messages + 1,
        input: d.input + r.input,
        output: d.output + r.output,
        cached: d.cached + r.cached,
        cost: d.cost + (r.cost ?? 0),
        saved: d.saved + r.saved,
      },
    };
  });
  modelUsageStore.set((p) => {
    const m = p[modelId] ?? { calls: 0, input: 0, output: 0, cost: 0, saved: 0 };
    return {
      ...p,
      [modelId]: {
        day: k,
        dayCalls: (m.day === k ? (m.dayCalls ?? 0) : 0) + 1,
        calls: m.calls + 1,
        input: m.input + r.input,
        output: m.output + r.output,
        cost: m.cost + (r.cost ?? 0),
        saved: m.saved + r.saved,
      },
    };
  });
}

export function weekDays(usage: Record<string, DayUsage>) {
  const labels = ["M", "T", "W", "T", "F", "S", "S"];
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7));
  return labels.map((label, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = dayKey(d);
    return { label, key, today: key === dayKey(now), active: (usage[key]?.messages ?? 0) > 0 };
  });
}

export function streaks(usage: Record<string, DayUsage>) {
  const keys = Object.keys(usage)
    .filter((k) => usage[k].messages > 0)
    .sort();
  let longest = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const k of keys) {
    const d = new Date(k + "T00:00:00");
    run = prev && Math.round((d.getTime() - prev.getTime()) / 86400000) === 1 ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = d;
  }
  let current = 0;
  const c = new Date();
  if (!usage[dayKey(c)]?.messages) c.setDate(c.getDate() - 1);
  while (usage[dayKey(c)]?.messages) {
    current++;
    c.setDate(c.getDate() - 1);
  }
  return { current, longest };
}

export const fmtNum = (n: number) =>
  n >= 1e6 ? (n / 1e6).toFixed(1) + "M" : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + "K" : String(Math.round(n));

export const money = (n: number) =>
  n === 0 ? "$0" : n < 0.01 ? "<$0.01" : "$" + n.toFixed(n < 1 ? 3 : 2);

export function dayLeft(model: import("./models").Model, mu: Record<string, ModelUsage>): number | null {
  if (!model.dayReq) return null;
  const u = mu[model.id];
  const used = u && u.day === dayKey() ? (u.dayCalls ?? 0) : 0;
  return Math.max(0, model.dayReq - used);
}
