import { useSyncExternalStore } from "react";
import { createActivity, pushEvent, saveActivity, type ActivityState } from "./activity";
import type { Result } from "./api";
import { reduceApiEvent } from "./chatJobs";
import { callWithFallback } from "./fallback";
import type { Attachment } from "./files";
import { PROVIDERS, type Model } from "./models";
import { chatsStore, keysStore, recordUsage, type ChatMsg } from "./store";
import { requestTokens, toUsage } from "./usage";

export function friendlyError(status: number, provider: string, detail = "") {
  const text =
    status === 401 ? `${provider} rejected the API key. Check it in Settings → Models and keys.`
    : status === 402 || /exhausted balance|insufficient (credits|balance|quota)/i.test(detail) ? `Not enough balance on your ${provider} account. Top it up and try again.`
    : status === 403 ? `${provider} denied access. Check the key permissions and your balance.`
    : status === 404 && /data policy|privacy/i.test(detail) ? "OpenRouter blocks free models until you allow them at openrouter.ai/settings/privacy."
    : status === 404 ? "This model is not available. Pick another one."
    : status === 405 ? "This server does not accept POST requests here."
    : status === 413 ? "This request is too large for this model's free limit. Start a new chat, compress it, or pick a model with a bigger limit."
    : status === 429 ? "Too many requests or the free limit is used up. Wait a little or pick another model."
    : status >= 500 ? "The model is overloaded or unavailable. Try again in a minute or pick another one."
    : "The request failed.";
  return detail ? `${text} (${status}: ${detail.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 200)})` : `${text} (${status})`;
}

/** Returns the HTML document from a model reply, or null when the reply holds no code. */
export function cleanGameHtml(reply: string): string | null {
  const text = reply.replace(/^```[\w-]*[ \t]*$/gm, "").trim();
  const start = text.search(/<!doctype html|<html[\s>]/i);
  const end = text.toLowerCase().lastIndexOf("</html>");
  if (start >= 0 && end > start) return text.slice(start, end + 7);
  if (start === 0 || /^<(canvas|script|style|body|div)[\s>]/i.test(text)) return text;
  return null;
}

export const MESH_MODELS = [
  { id: "fal-ai/trellis", name: "Trellis", note: "Higher quality geometry and textures" },
  { id: "fal-ai/triposr", name: "TripoSR", note: "Very fast" },
] as const;
export type MeshModel = (typeof MESH_MODELS)[number]["id"];

const FAL = "https://queue.fal.run/";
// Trellis and TripoSR accept only an image, so the text prompt is drawn first.
const IMAGE_MODEL = "fal-ai/flux/schnell";
const TIMEOUT = 5 * 60 * 1000;

export interface Job {
  kind: "code" | "mesh";
  prompt: string;
  partial?: string;
  input?: number;
  status: string;
  image?: string;
  error?: string;
  running: boolean;
  since: number;
  abort: AbortController;
  activity?: ActivityState;
}

let jobs: Record<string, Job> = {};
const listeners = new Set<() => void>();
const subscribe = (f: () => void) => {
  listeners.add(f);
  return () => void listeners.delete(f);
};
const update = (id: string, patch: Partial<Job>) => {
  jobs = { ...jobs, [id]: { ...jobs[id], ...patch } };
  listeners.forEach((f) => f());
};
export const useJob = (id: string): Job | undefined => useSyncExternalStore(subscribe, () => jobs[id]);

const wait = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      resolve();
    }, ms);
    signal.addEventListener("abort", stop, { once: true });
  });

async function falFetch(url: string, key: string, init: RequestInit): Promise<any> {
  if (!url.startsWith(FAL)) throw new Error("Unexpected address in the fal.ai response");
  const res = await fetch(url, { ...init, headers: { Authorization: `Key ${key}`, "Content-Type": "application/json" } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = data.detail ?? data.error ?? "";
    throw new Error(friendlyError(res.status, "fal.ai", typeof detail === "string" ? detail : JSON.stringify(detail)));
  }
  return data;
}

async function falRun(model: string, input: unknown, key: string, signal: AbortSignal, onStatus: (s: string) => void) {
  const job = await falFetch(FAL + model, key, { method: "POST", body: JSON.stringify(input), signal });
  const deadline = Date.now() + TIMEOUT;
  try {
    for (;;) {
      const state = await falFetch(job.status_url, key, { signal });
      if (state.status === "COMPLETED") break;
      if (Date.now() > deadline) throw new Error("fal.ai did not finish in 5 minutes. Try again later.");
      onStatus(state.status);
      await wait(1500, signal);
    }
    return await falFetch(job.response_url, key, { signal });
  } catch (e) {
    if (signal.aborted && job.cancel_url?.startsWith(FAL))
      fetch(job.cancel_url, { method: "PUT", headers: { Authorization: `Key ${key}` } }).catch(() => {});
    throw e;
  }
}

export async function generate3D(chatId: string, prompt: string, model: MeshModel, picture?: string) {
  const key = keysStore.get().fal;
  if (!key || jobs[chatId]?.running) return;
  const abort = new AbortController();
  update(chatId, { kind: "mesh", prompt, partial: undefined, status: "In queue", image: picture, error: undefined, running: true, since: Date.now(), abort, activity: undefined });
  try {
    let image = picture;
    if (!image) {
      const drawn = await falRun(
        IMAGE_MODEL,
        { prompt: `${prompt}. A single 3D object, whole and centered, three-quarter view, plain white background`, image_size: "square_hd" },
        key,
        abort.signal,
        (s) => update(chatId, { status: s === "IN_QUEUE" ? "In queue" : "Drawing the reference image" }),
      );
      image = drawn.images?.[0]?.url as string | undefined;
      if (!image) throw new Error("fal.ai returned no reference image");
      update(chatId, { image, status: "In queue" });
    }
    const mesh = await falRun(model, { image_url: image }, key, abort.signal, (s) =>
      update(chatId, { status: s === "IN_QUEUE" ? "In queue" : "Generating 3D mesh and textures" }),
    );
    const url: string | undefined = mesh.model_mesh?.url;
    if (!url) throw new Error("fal.ai returned no 3D file");
    const name = MESH_MODELS.find((m) => m.id === model)!.name;
    const ts = Date.now();
    chatsStore.set((p) =>
      p.map((c) =>
        c.id === chatId
          ? { ...c, updated: ts, messages: [...c.messages, { role: "user", content: prompt, ts, mesh: true }, { role: "assistant", content: url, ts, mesh: true, model: name, ms: ts - jobs[chatId].since }] }
          : c,
      ),
    );
    update(chatId, { status: "Done", running: false });
  } catch (e) {
    const error = abort.signal.aborted ? undefined : e instanceof TypeError ? "Network error: could not reach fal.ai." : (e as Error).message;
    update(chatId, { status: "", error, running: false });
  }
}

const append = (chatId: string, added: ChatMsg[]) =>
  chatsStore.set((p) => p.map((c) => (c.id === chatId ? { ...c, updated: Date.now(), messages: [...c.messages, ...added] } : c)));

/** Code requests carry only the newest version of the project, older ones are dropped. */
export function codeHistory(messages: ChatMsg[]) {
  const list = messages.filter((m) => !m.mesh && !m.error);
  const isCode = (m: ChatMsg) => m.role === "assistant" && m.content.startsWith("```html");
  const latest = list.filter(isCode).at(-1);
  return list.map((m) => ({
    role: m.role,
    content: isCode(m) && m !== latest ? "(earlier version omitted)" : m.content,
    files: m.files,
  }));
}

export async function generateCode(chatId: string, prompt: string, files: Attachment[], model: Model) {
  const chat = chatsStore.get().find((c) => c.id === chatId);
  const provider = PROVIDERS[model.provider];
  const key = keysStore.get()[provider.id];
  if (!chat?.project || !key || jobs[chatId]?.running) return;
  const project = chat.project.kind === "3D model" ? { ...chat.project, kind: "Game" as const } : chat.project;
  const user: ChatMsg = { role: "user", content: prompt, ts: Date.now(), files: files.length ? files : undefined };
  const abort = new AbortController();
  const since = Date.now();
  const history = codeHistory([...chat.messages, user]);
  const input = requestTokens(history);
  let activity = createActivity({
    provider: provider.name,
    model: model.name,
    modelId: model.id,
    inputTokens: input,
    since,
    maxAttempts: 4,
  });
  update(chatId, { kind: "code", input, prompt, partial: "", status: "", image: undefined, error: undefined, running: true, since, abort, activity });
  let partial = "";
  let timer = 0;
  let used = model;
  const flush = () => {
    if (timer) {
      clearTimeout(timer);
      timer = 0;
    }
    update(chatId, { partial, activity });
  };
  const schedule = (immediate = false) => {
    if (immediate) return flush();
    if (!timer) timer = window.setTimeout(flush, 180);
  };
  const finish = (reply: string, usage?: Result) => {
    const ts = Date.now();
    const html = cleanGameHtml(reply);
    saveActivity(
      ts,
      pushEvent(
        {
          ...activity,
          phase: "done",
          finishedAt: ts,
          outputChars: reply.length,
          outputTokens: usage && !usage.estimated ? usage.output : activity.outputTokens,
          inputTokens: usage && !usage.estimated ? usage.input : activity.inputTokens,
        },
        { kind: "ok", label: `Completed in ${((ts - since) / 1000).toFixed(2)}s` },
      ),
    );
    append(chatId, [user, { role: "assistant", content: html ? "```html\n" + html + "\n```" : reply, ts, ms: ts - since, model: used.name, usage: usage && toUsage(usage) }]);
  };
  try {
    const res = await callWithFallback(
      model,
      history,
      abort.signal,
      (full) => {
        const isFirst = !partial;
        partial = full;
        schedule(isFirst);
      },
      project,
      {
        onEvent: (e) => {
          const r = reduceApiEvent(activity, e);
          activity = r.next;
          schedule(r.immediate);
        },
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
      },
    );
    used = res.model;
    recordUsage(used.id, res, res.limits);
    finish(res.text, res);
    update(chatId, { running: false, activity });
  } catch (e) {
    used = (e as { model?: Model }).model ?? model;
    const spent = (e as { usage?: Result }).usage;
    if (spent) recordUsage(used.id, spent, spent.limits);
    if (partial) finish(partial, spent);
    const error = abort.signal.aborted ? undefined : e instanceof TypeError ? "Network error. Check your connection." : (e as Error).message;
    update(chatId, { running: false, error, activity: error ? pushEvent({ ...activity, phase: "error", finishedAt: Date.now() }, { kind: "error", label: error }) : activity });
  } finally {
    clearTimeout(timer);
  }
}
