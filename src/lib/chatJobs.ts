import { useSyncExternalStore } from "react";
import { callModel, type Result } from "./api";
import { callWithFallback } from "./fallback";
import { withText } from "./files";
import { PROVIDERS, type Model } from "./models";
import { splitReply, type CodeFile } from "./project";
import { chatsStore, keysStore, recordUsage, type Chat, type ChatMsg } from "./store";
import { contextOf, requestTokens, toUsage } from "./usage";

export interface ChatJob {
  kind: "reply" | "compress";
  text: string;
  since: number;
  input: number;
  abort: AbortController;
}

let jobs: Record<string, ChatJob> = {};
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
const set = (id: string, job?: ChatJob) => {
  jobs = { ...jobs };
  if (job) jobs[id] = job;
  else delete jobs[id];
  listeners.forEach((f) => f());
};
/** Lives outside the components, so a reply keeps streaming while another section is open. */
export const useChatJob = (id: string | null): ChatJob | undefined => useSyncExternalStore(subscribe, () => (id ? jobs[id] : undefined));

const patch = (id: string, change: Partial<Chat>) => chatsStore.set((p) => p.map((c) => (c.id === id ? { ...c, ...change } : c)));
const push = (id: string, msg: ChatMsg) =>
  chatsStore.set((p) => p.map((c) => (c.id === id ? { ...c, updated: Date.now(), messages: [...c.messages, msg] } : c)));

const failure = (e: unknown) => (e instanceof TypeError ? "Network error. Check your connection." : (e as Error).message);

/** Sends one request and records what it cost, even when it is stopped half way. */
async function ask(model: Model, history: ReturnType<typeof contextOf>, abort: AbortController, onText: (full: string) => void, instructions?: string) {
  const provider = PROVIDERS[model.provider];
  try {
    const res = await callModel(model, provider, keysStore.get()[provider.id], history, abort.signal, onText, undefined, instructions);
    recordUsage(model.id, res, res.limits);
    return res;
  } catch (e) {
    const spent = (e as { usage?: Result }).usage;
    if (spent) recordUsage(model.id, spent, spent.limits);
    throw e;
  }
}

/** Streams one reply for any thread and hands the finished messages to `add`. */
export async function run(key: string, model: Model, history: ReturnType<typeof contextOf>, add: (msg: ChatMsg) => void, fallback = false) {
  if (jobs[key]) return;
  const abort = new AbortController();
  const since = Date.now();
  const input = requestTokens(history);
  set(key, { kind: "reply", text: "", since, input, abort });
  let partial = "";
  let timer = 0;
  let used = model;
  const answer = (content: string, usage?: Result) =>
    add({ role: "assistant", content, ts: Date.now(), ms: Date.now() - since, model: used.name, usage: usage && toUsage(usage) });
  try {
    const show = (full: string) => {
      partial = full;
      timer ||= window.setTimeout(() => {
        timer = 0;
        set(key, { kind: "reply", text: partial, since, input, abort });
      }, 80);
    };
    let res: Result;
    if (fallback) {
      const got = await callWithFallback(model, history, abort.signal, show);
      used = got.model;
      res = got;
      recordUsage(used.id, res, res.limits);
    } else res = await ask(model, history, abort, show);
    answer(res.text, res);
  } catch (e) {
    const failed = (e as { model?: typeof model }).model;
    if (failed) {
      used = failed;
      const spent = (e as { usage?: Result }).usage;
      if (spent) recordUsage(used.id, spent, spent.limits);
    }
    if (partial) answer(partial, (e as { usage?: Result }).usage);
    if ((e as Error).name !== "AbortError") add({ role: "assistant", content: `Error: ${failure(e)}`, ts: Date.now(), model: used.name, error: true });
  } finally {
    clearTimeout(timer);
    set(key);
  }
}

export const stop = (key: string) => jobs[key]?.abort.abort();

export function replyTo(chatId: string, model: Model) {
  const chat = chatsStore.get().find((c) => c.id === chatId);
  if (chat) run(chatId, model, contextOf(chat), (msg) => push(chatId, msg), true);
}

/** Index of the last user message: everything before it can be cleared or compressed. */
export function cutPoint(chat: Chat) {
  for (let i = chat.messages.length - 1; i > (chat.skip ?? 0); i--) if (chat.messages[i].role === "user") return i;
  return null;
}

export function clearHistory(chat: Chat) {
  const skip = cutPoint(chat);
  if (skip !== null) patch(chat.id, { skip, summary: undefined });
}

export const restoreHistory = (id: string) => patch(id, { skip: undefined, summary: undefined });

const SUMMARY = `You condense a conversation so that it can be continued later. Keep every requirement, decision, name, number, preference and open question. Do not include code: the newest version of each file is attached separately. Reply with the summary only.`;

/** Replaces older messages with a summary plus the newest version of every file. Returns why it could not. */
export async function compressChat(chatId: string, model: Model): Promise<string | undefined> {
  const chat = chatsStore.get().find((c) => c.id === chatId);
  const skip = chat && cutPoint(chat);
  if (!chat || skip === null || skip === undefined || jobs[chatId]) return;
  const old = contextOf({ ...chat, messages: chat.messages.slice(0, skip) });
  const files = new Map<string, CodeFile>();
  const transcript = old
    .map((m) => {
      if (m.role === "user") return `User: ${withText(m.content, m.files?.filter((f) => f.kind === "text"))}`;
      const { parts } = splitReply(m.content);
      return `Assistant: ${parts.map((p) => (typeof p === "string" ? p : (files.set(p.name, p), `[file ${p.name}]`))).join("")}`;
    })
    .join("\n\n");
  // An earlier summary carries its own files.
  if (chat.summary) for (const p of splitReply(chat.summary.split('\n\nAttached file "')[0]).files) if (!files.has(p.name)) files.set(p.name, p);
  splitReply(chat.messages.slice(skip).map((m) => (m.role === "assistant" ? m.content : "")).join("\n\n")).files.forEach((f) => files.delete(f.name));

  const texts = new Map<string, string>();
  for (const m of chat.messages.slice(chat.skip ?? 0, skip)) for (const a of m.files ?? []) if (a.kind === "text") texts.set(a.name, a.text ?? "");
  const abort = new AbortController();
  const since = Date.now();
  const attached = old.flatMap((m) => m.files?.filter((f) => f.kind !== "text" && f.data) ?? []);
  const request = [{ role: "user" as const, content: transcript, files: attached }];
  set(chatId, { kind: "compress", text: "", since, input: requestTokens(request), abort });
  try {
    const res = await ask(model, request, abort, () => {}, SUMMARY);
    const code = [...files.values()].map((f) => `\`\`\`${f.lang} ${f.name}\n${f.code}\n\`\`\``).join("\n\n");
    const sources = [...texts].map(([name, text]) => `Attached file "${name}":\n\`\`\`\n${text}\n\`\`\``).join("\n\n");
    const kept = chat.summary?.match(/\n\nAttached file "[\s\S]*$/)?.[0] ?? "";
    const summary = `Summary of the earlier conversation:\n${res.text.trim()}${code ? `\n\nCurrent files:\n\n${code}` : ""}${sources ? `\n\n${sources}` : ""}${kept}`;
    if (requestTokens([{ content: summary }]) >= requestTokens(old)) return "A summary would not be shorter than the messages themselves, so nothing was changed.";
    patch(chatId, { skip, summary });
  } catch (e) {
    if ((e as Error).name !== "AbortError") return failure(e);
  } finally {
    set(chatId);
  }
}
