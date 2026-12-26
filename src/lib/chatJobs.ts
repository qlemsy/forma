import { useSyncExternalStore } from "react";
import { appendThought, createActivity, pushEvent, saveActivity, type ActivityState } from "./activity";
import { callModel, type ApiEvent, type Result } from "./api";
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
  activity: ActivityState;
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

/** Helper to apply structured ApiEvents onto an ActivityState. */
export function reduceApiEvent(prev: ActivityState, e: ApiEvent): { next: ActivityState; immediate: boolean } {
  if (e.type === "connected") {
    const next = pushEvent(
      { ...prev, phase: "waiting", httpStatus: e.status, connectMs: e.connectMs },
      { kind: "info", label: `HTTP ${e.status} in ${(e.connectMs / 1000).toFixed(2)}s — waiting for first token` },
    );
    return { next, immediate: true };
  }
  if (e.type === "host") {
    const next = pushEvent({ ...prev, host: e.host }, { kind: "info", label: `Routed via ${e.host}` });
    return { next, immediate: true };
  }
  if (e.type === "keepalive") {
    const keepAlives = prev.keepAlives + 1;
    const base: ActivityState = { ...prev, keepAlives, note: e.comment };
    const next =
      keepAlives === 1 || keepAlives % 3 === 0
        ? pushEvent(base, { kind: "info", label: e.comment ? `Server heartbeat: ${e.comment}` : `Server keep-alive #${keepAlives}` })
        : base;
    return { next, immediate: keepAlives === 1 };
  }
  if (e.type === "thought") {
    const nowMs = Math.max(0, Date.now() - prev.since);
    let next: ActivityState = {
      ...prev,
      phase: prev.outputChars > 0 ? "streaming" : "thinking",
      thoughtChars: e.totalChars,
      thoughtText: appendThought(prev.thoughtText, e.chunk),
      ttftMs: prev.ttftMs ?? nowMs,
    };
    if (e.firstThought) {
      next = pushEvent(next, { kind: "info", label: `Model started thinking (${(nowMs / 1000).toFixed(2)}s)` });
    }
    return { next, immediate: e.firstThought };
  }
  if (e.type === "text") {
    const nowMs = Math.max(0, Date.now() - prev.since);
    let next: ActivityState = {
      ...prev,
      phase: "streaming",
      outputChars: e.full.length,
      ttftMs: prev.ttftMs ?? nowMs,
      firstTextMs: prev.firstTextMs ?? nowMs,
    };
    if (e.firstText) {
      console.debug(`[forma] TTFT ${Math.round(nowMs)}ms · ${prev.provider} · ${prev.model}`);
      next = pushEvent(next, { kind: "ok", label: `First token received (${(nowMs / 1000).toFixed(2)}s)` });
    }
    return { next, immediate: e.firstText };
  }
  if (e.type === "usage") {
    const next: ActivityState = {
      ...prev,
      inputTokens: e.input ?? prev.inputTokens,
      outputTokens: e.output ?? prev.outputTokens,
      thoughtTokens: e.thoughtTokens ?? prev.thoughtTokens,
    };
    return { next, immediate: false };
  }
  return { next: prev, immediate: false };
}

/** Sends one request and records what it cost, even when it is stopped half way. */
async function ask(
  model: Model,
  history: ReturnType<typeof contextOf>,
  abort: AbortController,
  onText: (full: string) => void,
  instructions?: string,
  onEvent?: (e: ApiEvent) => void,
) {
  const provider = PROVIDERS[model.provider];
  try {
    const res = await callModel(model, provider, keysStore.get()[provider.id], history, abort.signal, onText, undefined, instructions, { onEvent });
    recordUsage(model.id, res, res.limits);
    return res;
  } catch (e) {
    const spent = (e as { usage?: Result }).usage;
    if (spent) recordUsage(model.id, spent, spent.limits);
    throw e;
  }
}

export interface RunOutcome {
  ok: boolean;
  content?: string;
  model: Model;
  aborted?: boolean;
}

/** Streams one reply for any thread and hands the finished messages to `add`. */
export async function run(
  key: string,
  model: Model,
  history: ReturnType<typeof contextOf>,
  add: (msg: ChatMsg) => void,
  fallback = false,
  instructions?: string,
): Promise<RunOutcome | undefined> {
  if (jobs[key]) return undefined;
  const abort = new AbortController();
  const since = Date.now();
  const input = requestTokens(history);
  let activity = createActivity({
    provider: PROVIDERS[model.provider].name,
    model: model.name,
    modelId: model.id,
    inputTokens: input,
    since,
    maxAttempts: fallback ? 4 : 1,
  });
  let partial = "";
  let timer = 0;
  let used = model;

  const flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    if (jobs[key]) set(key, { kind: "reply", text: partial, since, input, abort, activity });
  };
  const schedule = (immediate = false) => {
    if (immediate) return flush();
    if (!timer) timer = window.setTimeout(flush, 60);
  };

  set(key, { kind: "reply", text: "", since, input, abort, activity });

  const onEvent = (e: ApiEvent) => {
    const r = reduceApiEvent(activity, e);
    activity = r.next;
    schedule(r.immediate);
  };

  const answer = (content: string, usage?: Result) => {
    const ts = Date.now();
    const finalActivity: ActivityState = {
      ...pushEvent(
        {
          ...activity,
          phase: "done",
          finishedAt: ts,
          outputChars: content.length,
          outputTokens: usage && !usage.estimated ? usage.output : activity.outputTokens,
          inputTokens: usage && !usage.estimated ? usage.input : activity.inputTokens,
        },
        { kind: "ok", label: `Completed in ${((ts - since) / 1000).toFixed(2)}s` },
      ),
    };
    saveActivity(ts, finalActivity);
    add({ role: "assistant", content, ts, ms: ts - since, model: used.name, usage: usage && toUsage(usage) });
  };

  try {
    const show = (full: string) => {
      const isFirst = !partial;
      partial = full;
      schedule(isFirst);
    };
    let res: Result;
    if (fallback) {
      const got = await callWithFallback(model, history, abort.signal, show, undefined, {
        onEvent,
        onAttempt: ({ model: nextModel, providerName, attempt, maxAttempts, previousModel, reason }) => {
          used = nextModel;
          const base: ActivityState = {
            ...activity,
            phase: previousModel ? "retrying" : "connecting",
            provider: providerName,
            model: nextModel.name,
            modelId: nextModel.id,
            host: undefined,
            httpStatus: undefined,
            connectMs: undefined,
            attempt,
            maxAttempts,
          };
          activity = previousModel
            ? pushEvent(base, {
                kind: "warn",
                label: `${previousModel.name} failed (${reason}) → trying ${nextModel.name} (${attempt}/${maxAttempts})`,
              })
            : {
                ...base,
                events:
                  attempt === 1 && nextModel.id === model.id
                    ? base.events
                    : [...base.events, { at: Math.max(0, Date.now() - since), kind: "info", label: `Calling ${providerName} (${nextModel.name})` }],
              };
          schedule(true);
        },
      });
      used = got.model;
      res = got;
      recordUsage(used.id, res, res.limits);
    } else {
      res = await ask(model, history, abort, show, instructions, onEvent);
    }
    answer(res.text, res);
    return { ok: true, content: res.text, model: used };
  } catch (e) {
    const failed = (e as { model?: typeof model }).model;
    if (failed) {
      used = failed;
      const spent = (e as { usage?: Result }).usage;
      if (spent) recordUsage(used.id, spent, spent.limits);
    }
    if (partial) answer(partial, (e as { usage?: Result }).usage);
    const aborted = (e as Error).name === "AbortError";
    if (!aborted) {
      const ts = Date.now();
      const errMsg = failure(e);
      saveActivity(ts, pushEvent({ ...activity, phase: "error", finishedAt: ts }, { kind: "error", label: errMsg }));
      add({ role: "assistant", content: `Error: ${errMsg}`, ts, model: used.name, error: true });
    }
    return { ok: false, content: partial || undefined, model: used, aborted };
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
  const old = contextOf({ ...chat, messages: chat.messages.slice(0, skip) }, undefined, true);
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
  const input = requestTokens(request);
  let activity = createActivity({
    provider: PROVIDERS[model.provider].name,
    model: model.name,
    modelId: model.id,
    inputTokens: input,
    since,
    note: `Compressing chat via ${PROVIDERS[model.provider].name} (${model.name})`,
  });
  set(chatId, { kind: "compress", text: "", since, input, abort, activity });
  try {
    const res = await ask(model, request, abort, () => {}, SUMMARY, (e) => {
      const r = reduceApiEvent(activity, e);
      activity = r.next;
      if (r.immediate && jobs[chatId]) set(chatId, { kind: "compress", text: "", since, input, abort, activity });
    });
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
