import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Columns3, Download, MessageSquare, Paperclip, Plus, RefreshCw, RotateCcw, Square, Users, X } from "lucide-react";
import { DeliveryToggle, FileChips } from "../components/Composer";
import { Reply } from "../components/Reply";
import { SpendPill } from "../components/Spend";
import { Status, WorkedBadge } from "../components/Status";
import { run, stop, useChatJob } from "../lib/chatJobs";
import { ACCEPT, MAX_FILES, readAttachment, type Attachment } from "../lib/files";
import { CopyButton } from "../lib/markdown";
import { allModels, findModel, PROVIDERS, type Model } from "../lib/models";
import { chatsStore, createStore, customModelsStore, dayLeft, keysStore, modelUsageStore, settingsStore, uid, useStore, type ChatMsg } from "../lib/store";
import { contextOf, count, est, inputCost, overBudget, requestTokens, usageLabel } from "../lib/usage";
import { download } from "./Templates";

type ArenaMode = "compare" | "coop";

interface Slot {
  id: string;
  model: string;
  messages: ChatMsg[];
}

interface ArenaState {
  mode: ArenaMode;
  slots: Slot[];
}

const MAX = 3;
const DEFAULTS = ["anthropic/claude-sonnet-5-6", "openai/gpt-6.2-sol", "google/gemini-3.8-flash"];
const arenaStore = createStore<ArenaState>("forma.arena", { mode: "compare", slots: [] });

const slot = (model: string): Slot => ({ id: uid(), model, messages: [] });

/** Returns distinct model IDs, preferring models where the user already has a key (including multiple models of the same provider). */
function pickDistinctModel(exclude: string[], custom: Model[], keys = keysStore.get()): string {
  const excluded = new Set(exclude);
  const catalog = allModels(custom).filter((m) => !m.custom && !m.tags.includes("tiny"));
  const keyedDiff = catalog.find((m) => keys[m.provider] && !excluded.has(m.id));
  if (keyedDiff) return keyedDiff.id;
  const anyDiff = DEFAULTS.find((id) => !excluded.has(id)) ?? catalog.find((m) => !excluded.has(m.id))?.id;
  return anyDiff ?? DEFAULTS[0];
}

/** Starts with 2 DISTINCT models that already have a key whenever possible. */
function starters(custom: Model[] = customModelsStore.get()): Slot[] {
  const keys = keysStore.get();
  const preferred = [settingsStore.get().model, ...DEFAULTS].filter((id) => keys[id.split("/")[0]]);
  const first = preferred[0] ?? DEFAULTS[0];
  const second = preferred.find((id) => id !== first) ?? pickDistinctModel([first], custom, keys);
  return [slot(first), slot(second)];
}

const change = (id: string, patch: (s: Slot) => Partial<Slot>) =>
  arenaStore.set((a) => ({ ...a, slots: a.slots.map((s) => (s.id === id ? { ...s, ...patch(s) } : s)) }));
const add = (id: string, msg: ChatMsg) => change(id, (s) => ({ messages: [...s.messages, msg] }));
/** Matches the question by reference or timestamp so replies are never silently dropped. */
const answer = (id: string, question: ChatMsg, reply: ChatMsg) =>
  change(id, (s) => ({
    messages: s.messages.some((m) => m === question || (m.role === "user" && m.ts === question.ts)) ? [...s.messages, reply] : s.messages,
  }));

const BUILDER_INSTRUCTIONS = `You are AI #1 (Builder) in a 2-AI team working on ONE project together.
Deliver a complete, clean, working solution for the user's request.
- If building a website, app, or game, output one self-contained HTML file inside a single \`\`\`html block with CSS and JS inline, mobile-friendly and responsive.
- Briefly summarize what you built after the code.`;

const REVIEWER_INSTRUCTIONS = `You are AI #2 (Reviewer & Improver) in a 2-AI team working on ONE project together.
You receive the user's original request and AI #1 (Builder)'s draft.
Your job:
1. Briefly list the real bugs, missing edge cases, UX or mobile issues you spotted (max 4 short bullets).
2. Output the IMPROVED, complete, working final version (never partial diffs — for HTML/apps/games return the full self-contained \`\`\`html block).
3. Keep the tone concise and reply in the user's language.`;

interface Props {
  onOpenModel: (id: string) => void;
  onOpenChat: (id: string) => void;
}

export function Arena({ onOpenModel, onOpenChat }: Props) {
  const { mode = "compare", slots } = useStore(arenaStore);
  const custom = useStore(customModelsStore);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [running, setRunning] = useState<Record<string, boolean>>({});
  const [coopStage, setCoopStage] = useState<string | null>(null);
  const coopAbortRef = useRef(false);
  const picker = useRef<HTMLInputElement>(null);
  const busy = slots.some((s) => running[s.id]) || Boolean(coopStage);

  useEffect(() => {
    if (arenaStore.get().slots.length < 2) arenaStore.set((a) => ({ ...a, slots: starters(custom) }));
  }, []);

  const hasDuplicates = new Set(slots.map((s) => s.model)).size < slots.length;

  const fixDuplicates = () => {
    const used: string[] = [];
    arenaStore.set((a) => ({
      ...a,
      slots: a.slots.map((s) => {
        if (!used.includes(s.model)) {
          used.push(s.model);
          return s;
        }
        const next = pickDistinctModel(used, custom);
        used.push(next);
        return { ...s, model: next };
      }),
    }));
    setNotice("");
  };

  const switchMode = (next: ArenaMode) => {
    if (busy || next === mode) return;
    setNotice("");
    arenaStore.set((a) => ({
      ...a,
      mode: next,
      slots: next === "coop" ? a.slots.slice(0, 2) : a.slots,
    }));
  };

  async function addFiles(list: File[]) {
    setNotice("");
    for (const file of list) {
      try {
        const a = await readAttachment(file);
        setFiles((p) => (p.length < MAX_FILES ? [...p, a] : p));
      } catch (e) {
        setNotice((e as Error).message);
      }
    }
  }

  function validateSlots(targetSlots: Slot[], msg: ChatMsg): boolean {
    const keys = keysStore.get();
    let total = 0;
    for (const s of targetSlots) {
      const model = findModel(s.model, custom);
      if (!keys[model.provider]) {
        setNotice(`Add your ${PROVIDERS[model.provider].name} API key to use ${model.name}.`);
        onOpenModel(model.id);
        return false;
      }
      if (dayLeft(model, modelUsageStore.get()) === 0) {
        setNotice(`The daily request limit for ${model.name} is used up. Pick another model.`);
        return false;
      }
      const tokens = requestTokens(contextOf(s, msg));
      if (model.ctx && tokens > model.ctx) {
        setNotice(`This is about ${count(tokens)} tokens, more than ${model.name} can read.`);
        return false;
      }
      total += inputCost(model, tokens) ?? 0;
    }
    const over = overBudget(total);
    if (over) {
      setNotice(over);
      return false;
    }
    return true;
  }

  async function send() {
    const text = input.trim();
    if ((!text && !files.length) || busy) return;
    setNotice("");
    const activeSlots = mode === "coop" ? slots.slice(0, 2) : slots;
    const msg: ChatMsg = { role: "user", content: text, ts: Date.now(), files: files.length ? files : undefined };
    if (!validateSlots(activeSlots, msg)) return;

    setInput("");
    setFiles([]);

    if (mode === "compare") {
      activeSlots.forEach((s) => {
        add(s.id, msg);
        run(s.id, findModel(s.model, custom), contextOf(s, msg), (reply) => answer(s.id, msg, reply));
      });
      return;
    }

    // Co-op mode: AI #1 (Builder) runs first, then AI #2 (Reviewer & Improver) refines AI #1's result.
    const [builderSlot, reviewerSlot] = activeSlots;
    if (!builderSlot || !reviewerSlot) return;
    const builderModel = findModel(builderSlot.model, custom);
    const reviewerModel = findModel(reviewerSlot.model, custom);
    coopAbortRef.current = false;

    const prevFinal = reviewerSlot.messages.filter((m) => m.role === "assistant" && !m.error).at(-1)?.content;
    const builderMsg: ChatMsg = prevFinal
      ? { ...msg, content: `User request:\n${text}\n\nLatest team version to build upon:\n${prevFinal}` }
      : msg;

    add(builderSlot.id, msg);
    setCoopStage(`Stage 1/2: ${builderModel.name} (Builder) is working…`);
    const stage1 = await run(
      builderSlot.id,
      builderModel,
      [{ role: "user", content: builderMsg.content, files: builderMsg.files }],
      (reply) => answer(builderSlot.id, msg, reply),
      true,
      BUILDER_INSTRUCTIONS,
    );

    if (coopAbortRef.current || !stage1?.ok || !stage1.content) {
      setCoopStage(null);
      if (!stage1?.aborted && !coopAbortRef.current) setNotice("Stage 1 (Builder) failed — Stage 2 was skipped.");
      return;
    }

    const reviewPrompt = `Original user request:\n${text}\n\n---\n\nAI #1 (${stage1.model.name} · Builder) produced:\n${stage1.content}\n\n---\n\nReview AI #1's work carefully and return the improved complete final version.`;
    const reviewUserMsg: ChatMsg = { role: "user", content: text, ts: Date.now() + 1, files: msg.files };
    add(reviewerSlot.id, reviewUserMsg);
    setCoopStage(`Stage 2/2: ${reviewerModel.name} (Reviewer) is improving…`);
    await run(
      reviewerSlot.id,
      reviewerModel,
      [{ role: "user", content: reviewPrompt, files: msg.files }],
      (reply) => answer(reviewerSlot.id, reviewUserMsg, reply),
      true,
      REVIEWER_INSTRUCTIONS,
    );
    setCoopStage(null);
  }

  const retrySlot = (s: Slot, switchModel = false) => {
    if (busy) return;
    setNotice("");
    const lastUser = [...s.messages].reverse().find((m) => m.role === "user");
    if (!lastUser) return;
    let targetModelId = s.model;
    if (switchModel) {
      targetModelId = pickDistinctModel(slots.map((x) => x.model), custom);
      change(s.id, () => ({ model: targetModelId }));
    }
    const model = findModel(targetModelId, custom);
    if (!keysStore.get()[model.provider]) {
      setNotice(`Add your ${PROVIDERS[model.provider].name} API key to use ${model.name}.`);
      return onOpenModel(model.id);
    }
    const hist = contextOf({ messages: s.messages.slice(0, s.messages.lastIndexOf(lastUser) + 1) });
    run(s.id, model, hist, (reply) => answer(s.id, lastUser, reply), switchModel);
  };

  const stopAll = () => {
    coopAbortRef.current = true;
    slots.forEach((s) => stop(s.id));
    setCoopStage(null);
  };

  const answers = slots.map((s) => {
    const last = s.messages[s.messages.length - 1];
    return !running[s.id] && last?.role === "assistant" && !last.error ? last : null;
  });
  const best = (value: (m: ChatMsg) => number | null | undefined) => {
    const all = answers.map((m) => (m ? (value(m) ?? null) : null));
    const known = all.filter((v): v is number => v !== null);
    if (known.length < 2 || known.length < slots.length || new Set(known).size === 1) return -1;
    return all.indexOf(Math.min(...known));
  };
  const fastest = mode === "compare" ? best((m) => m.ms) : -1;
  const cheapest = mode === "compare" ? best((m) => m.usage?.cost) : -1;

  const remove = (id: string) => {
    stop(id);
    arenaStore.set((a) => ({ ...a, slots: a.slots.filter((s) => s.id !== id) }));
  };

  const keep = (s: Slot) => {
    const id = uid();
    chatsStore.set((p) => [{ id, title: (s.messages[0]?.content || "Team project").slice(0, 48), updated: Date.now(), messages: s.messages }, ...p]);
    settingsStore.set((v) => ({ ...v, model: s.model }));
    onOpenChat(id);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2 pt-3 md:px-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-lg font-semibold">{mode === "coop" ? "2-AI Team" : "Compare models"}</h1>
          <div className="flex rounded-full border border-line bg-panel p-0.5 text-xs">
            <button
              type="button"
              aria-pressed={mode === "compare"}
              onClick={() => switchMode("compare")}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition ${
                mode === "compare" ? "bg-line text-ink" : "text-mute hover:text-ink"
              }`}
            >
              <Columns3 size={13} /> Compare
            </button>
            <button
              type="button"
              aria-pressed={mode === "coop"}
              onClick={() => switchMode("coop")}
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 transition ${
                mode === "coop" ? "bg-accent/20 text-accent" : "text-mute hover:text-ink"
              }`}
            >
              <Users size={13} /> Co-op (2 AIs)
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {mode === "compare" && slots.length < MAX && (
            <button
              onClick={() =>
                arenaStore.set((a) => ({
                  ...a,
                  slots: [...a.slots, slot(pickDistinctModel(a.slots.map((x) => x.model), custom))],
                }))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs transition hover:border-accent"
            >
              <Plus size={13} /> Add model
            </button>
          )}
          <button
            onClick={() => {
              stopAll();
              arenaStore.set((a) => ({ ...a, slots: a.slots.map((s) => ({ ...s, messages: [] })) }));
              setNotice("");
            }}
            disabled={!slots.some((s) => s.messages.length)}
            className="rounded-lg border border-line px-3 py-1.5 text-xs transition enabled:hover:border-accent disabled:opacity-40"
          >
            {mode === "coop" ? "New project" : "New comparison"}
          </button>
        </div>
      </div>

      {hasDuplicates && (
        <div className="mx-3 mb-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs text-amber-300 md:mx-4">
          <span>
            The same model is selected in multiple columns — both will hit the same rate limits or 503 overload.
          </span>
          <button
            type="button"
            onClick={fixDuplicates}
            className="shrink-0 rounded-lg border border-amber-400/40 bg-bg/50 px-2.5 py-1 text-[11px] text-ink transition hover:border-accent hover:text-accent"
          >
            Pick different models
          </button>
        </div>
      )}

      {coopStage && (
        <div className="mx-3 mb-2 flex items-center gap-2 rounded-xl border border-accent/30 bg-accent/10 px-3 py-1.5 text-xs text-accent md:mx-4">
          <span className="h-2 w-2 animate-pulse rounded-full bg-accent" />
          <span>{coopStage}</span>
        </div>
      )}

      <div className="flex min-h-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto px-3 md:px-4">
        {slots.map((s, i) => (
          <Column
            key={s.id}
            data={s}
            roleLabel={mode === "coop" ? (i === 0 ? "1 · Builder" : "2 · Reviewer") : undefined}
            fastest={i === fastest}
            cheapest={i === cheapest}
            removable={mode === "compare" && slots.length > 2}
            busy={busy}
            onRemove={() => remove(s.id)}
            onKeep={() => keep(s)}
            onOpenModel={onOpenModel}
            onPreview={setPreview}
            onRetry={(sw) => retrySlot(s, sw)}
            onRunning={(on) => setRunning((r) => (!!r[s.id] === on ? r : { ...r, [s.id]: on }))}
          />
        ))}
      </div>

      <div className="mx-auto w-full max-w-3xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2.5">
        <div className="rounded-2xl border border-line bg-panel shadow-lg shadow-black/30 transition focus-within:border-accent/60">
          <FileChips files={files} onRemove={(i) => setFiles((p) => p.filter((_, j) => j !== i))} />
          <textarea
            value={input}
            rows={2}
            onChange={(e) => setInput(e.target.value)}
            onPaste={(e) => {
              const pasted = Array.from(e.clipboardData.files);
              if (pasted.length) {
                e.preventDefault();
                addFiles(pasted);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            placeholder={
              mode === "coop"
                ? "Describe the project — AI #1 builds it, AI #2 reviews & improves it"
                : `One prompt for ${slots.length} models`
            }
            className="block w-full resize-none bg-transparent px-4 pt-3.5 text-base outline-none placeholder:text-mute"
          />
          <div className="flex items-center justify-between px-2 pb-2 pt-1">
            <input
              ref={picker}
              type="file"
              multiple
              accept={ACCEPT}
              className="hidden"
              onChange={(e) => {
                addFiles(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
            <button onClick={() => picker.current?.click()} title="Attach files" className="rounded-lg p-1.5 text-mute transition hover:bg-line hover:text-ink">
              <Paperclip size={16} />
            </button>
            {busy ? (
              <button onClick={stopAll} title="Stop" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-line text-ink transition hover:bg-hover">
                <Square size={13} fill="currentColor" />
              </button>
            ) : (
              <button
                onClick={send}
                disabled={!input.trim() && !files.length}
                title="Send"
                className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-accent text-black transition enabled:hover:scale-105 disabled:opacity-30"
              >
                <ArrowUp size={17} />
              </button>
            )}
          </div>
        </div>
        <div className="relative mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-mute">
          <DeliveryToggle />
          <SpendPill />
        </div>
        {notice && <div className="mt-2 text-center text-xs text-amber-400">{notice}</div>}
      </div>

      {preview !== null &&
        createPortal(
          <div className="anim-fade fixed inset-0 z-50 flex flex-col bg-bg text-ink">
            <div className="flex items-center justify-between border-b border-line px-4 py-2">
              <span className="text-sm font-medium">Preview</span>
              <div className="flex gap-2">
                <button onClick={() => download("page.html", preview)} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute hover:bg-line hover:text-ink">
                  <Download size={13} /> Download .html
                </button>
                <button onClick={() => setPreview(null)} title="Close preview" className="rounded-md p-1.5 text-mute hover:bg-line hover:text-ink">
                  <X size={18} />
                </button>
              </div>
            </div>
            <iframe title="preview" srcDoc={preview} sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock" className="min-h-0 flex-1 bg-white" />
          </div>,
          document.body,
        )}
    </div>
  );
}

interface ColumnProps {
  data: Slot;
  roleLabel?: string;
  fastest: boolean;
  cheapest: boolean;
  removable: boolean;
  busy: boolean;
  onRemove: () => void;
  onKeep: () => void;
  onOpenModel: (id: string) => void;
  onPreview: (html: string) => void;
  onRetry: (switchModel: boolean) => void;
  onRunning: (on: boolean) => void;
}

function Column({ data, roleLabel, fastest, cheapest, removable, busy, onRemove, onKeep, onOpenModel, onPreview, onRetry, onRunning }: ColumnProps) {
  const custom = useStore(customModelsStore);
  const keys = useStore(keysStore);
  const { delivery } = useStore(settingsStore);
  const job = useChatJob(data.id);
  const model: Model = findModel(data.model, custom);
  const scroller = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const zip = delivery === "zip";
  const request = data.messages.filter((m) => m.role === "user").at(-1)?.content ?? "";

  useEffect(() => onRunning(!!job), [!!job]);
  useEffect(() => {
    const el = scroller.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [data.messages.length, job?.text]);

  const onColScroll = () => {
    const el = scroller.current;
    if (!el) return;
    stickRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 100;
  };

  return (
    <section className="flex w-[88%] shrink-0 snap-center flex-col overflow-hidden rounded-2xl border border-line bg-card/40 md:w-auto md:min-w-0 md:flex-1 md:shrink">
      <div className="flex items-center gap-1.5 border-b border-line px-2 py-1.5">
        {roleLabel && (
          <span className="shrink-0 rounded-md bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-accent">{roleLabel}</span>
        )}
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: PROVIDERS[model.provider].color }} />
        <select
          aria-label="Model"
          value={model.id}
          disabled={!!job}
          onChange={(e) => change(data.id, () => ({ model: e.target.value }))}
          className="min-w-0 flex-1 truncate rounded-md bg-transparent py-1 text-sm text-ink outline-none"
        >
          {Object.values(PROVIDERS).map((p) => (
            <optgroup key={p.id} label={p.name} className="bg-panel">
              {allModels(custom)
                .filter((m) => m.provider === p.id)
                .map((m) => (
                  <option key={m.id} value={m.id} className="bg-panel">
                    {m.name}
                    {m.free && !m.name.includes("(free)") ? " · free" : ""}
                  </option>
                ))}
            </optgroup>
          ))}
        </select>
        {!keys[model.provider] && (
          <button onClick={() => onOpenModel(model.id)} className="whitespace-nowrap rounded bg-amber-500/15 px-1.5 text-[10px] text-amber-400">
            key needed
          </button>
        )}
        {removable && (
          <button onClick={onRemove} title="Remove model" className="rounded p-1 text-mute hover:text-ink">
            <X size={14} />
          </button>
        )}
      </div>

      <div ref={scroller} onScroll={onColScroll} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-3">
        {!data.messages.length && (
          <div className="py-10 text-center text-sm text-mute">
            {roleLabel?.startsWith("1")
              ? `${model.name} writes the initial solution / code.`
              : roleLabel?.startsWith("2")
                ? `${model.name} reviews AI #1's work and returns the improved final version.`
                : `The answer from ${model.name} appears here.`}
          </div>
        )}
        {data.messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="flex justify-end">
              <div className="max-w-[90%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-card px-3 py-2 text-sm">
                {m.files?.map((f, j) => (
                  <div key={j} className="truncate text-xs text-mute">
                    {f.name}
                  </div>
                ))}
                {m.content.length > 600 ? m.content.slice(0, 600) + "…" : m.content}
              </div>
            </div>
          ) : (
            <div key={i} className="min-w-0 break-words">
              {m.error ? (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
                  <div>{m.content}</div>
                  {!busy && i === data.messages.length - 1 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => onRetry(false)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-400/30 bg-bg/50 px-2 py-1 text-[11px] text-ink transition hover:border-accent hover:text-accent"
                      >
                        <RotateCcw size={11} /> Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => onRetry(true)}
                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-bg/50 px-2 py-1 text-[11px] text-ink transition hover:border-accent hover:text-accent"
                      >
                        <RefreshCw size={11} /> Try another model
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <Reply text={m.content} title={(data.messages[0]?.content || "comparison").slice(0, 48)} model={m.model} zip={zip} onPreview={onPreview} />
              )}
              {!m.error && (
                <div className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] tabular-nums text-mute">
                  <span>{m.model}</span>
                  {m.ms !== undefined && <WorkedBadge ts={m.ts} ms={m.ms} />}
                  {m.usage && <span>· {usageLabel(m.usage)}</span>}
                  <CopyButton text={m.content} className="!px-1.5 !py-0.5 text-[11px]" />
                </div>
              )}
            </div>
          ),
        )}
        {job && (
          <div>
            {job.text && <Reply text={job.text} title="" zip={zip} live onPreview={onPreview} />}
            <div className="mt-2">
              <Status since={job.since} request={request} text={job.text} activity={job.activity} />
            </div>
            <div className="mt-1 text-[11px] tabular-nums text-mute">
              ~{count(job.input)} in · ~{count(est(job.text))} out
            </div>
          </div>
        )}
      </div>

      {(fastest || cheapest || data.messages.some((m) => m.role === "assistant" && !m.error)) && !job && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-line px-2 py-1.5">
          {fastest && <span className="rounded bg-accent/15 px-1.5 text-[10px] text-accent">Fastest</span>}
          {cheapest && <span className="rounded bg-accent/15 px-1.5 text-[10px] text-accent">Cheapest</span>}
          <button onClick={onKeep} className="ml-auto inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute hover:bg-line hover:text-ink">
            <MessageSquare size={12} /> {roleLabel?.startsWith("2") ? "Open final in chat" : "Continue in chat"}
          </button>
        </div>
      )}
    </section>
  );
}
