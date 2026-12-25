import { withText, type Attachment } from "./files";
import type { Model } from "./models";
import { sessionStore, settingsStore, type Chat, type ChatMsg, type Usage } from "./store";

export const est = (s: string) => Math.ceil(s.length / 4);
export const count = (n: number) => Math.round(n).toLocaleString("en-US");
export const usd = (n: number) => (n === 0 ? "$0" : n < 0.0001 ? "<$0.0001" : "$" + n.toFixed(n < 1 ? 4 : 2));

export const toUsage = ({ input, output, cached, cost, estimated, charged }: Usage): Usage => ({ input, output, cached, cost, estimated, charged });

export function usageLabel(u: Usage) {
  const rough = u.estimated ? "~" : "";
  const price = u.cost === null ? "price unknown" : `${u.charged ? "" : "≈ "}${usd(u.cost)}`;
  return `${rough}${count(u.input)} in · ${rough}${count(u.output)} out${u.cached ? ` · ${count(u.cached)} cached` : ""} · ${price}`;
}

export const inputCost = (model: Model, tokens: number) => (model.priceIn ? (tokens / 1e6) * model.priceIn : model.free ? 0 : null);

export const fileTokens = (files: Attachment[] = []) => files.reduce((n, f) => n + (f.data || f.text ? (f.tokens ?? 0) : 0), 0);

/** Rough size of the next request: the instructions plus everything that will be sent. */
export function requestTokens(history: { content: string; files?: Attachment[] }[]) {
  const sent = history.reduce((n, m) => n + est(withText(m.content, m.files)) + fileTokens(m.files?.filter((f) => f.data)), 0);
  return sent + 700 + est(settingsStore.get().rules);
}

/** The messages that go to the model, honouring cleared, compressed, and windowed history. */
export function contextOf(chat: Pick<Chat, "messages" | "skip" | "summary">, next?: ChatMsg, ignoreWindow = false) {
  let list = [...chat.messages.slice(chat.skip ?? 0), ...(next ? [next] : [])]
    .filter((m) => !m.error)
    .map((m) => ({ role: m.role, content: m.content, files: m.files }));
  const cap = ignoreWindow ? 0 : settingsStore.get().contextWindow;
  if (cap > 0 && list.length > cap) {
    list = list.slice(-cap);
    // Keep conversation alternating starting with a user turn when possible.
    if (list.length > 1 && list[0].role === "assistant") list = list.slice(1);
  }
  if (chat.summary && list.length) list[0] = { ...list[0], content: `${chat.summary}\n\n---\n\n${list[0].content}` };
  return list;
}

/** Why the next request should not be sent, or null when the session limit allows it. */
export function overBudget(nextCost: number | null) {
  const { limit } = settingsStore.get();
  if (!limit) return null;
  const spent = sessionStore.get().cost;
  if (spent >= limit) return `Session spending limit of ${usd(limit)} is reached. Raise or reset it to continue.`;
  if (nextCost && spent + nextCost > limit) return `This request is estimated at ≈ ${usd(nextCost)}, more than the ${usd(limit - spent)} left of your session limit.`;
  return null;
}
