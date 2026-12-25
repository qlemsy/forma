import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Download, MessageSquare, Paperclip, Plus, Square, X } from "lucide-react";
import { DeliveryToggle, FileChips } from "../components/Composer";
import { Reply } from "../components/Reply";
import { SpendPill } from "../components/Spend";
import { Status, WorkedBadge } from "../components/Status";
import { CopyButton } from "../lib/markdown";
import { run, stop, useChatJob } from "../lib/chatJobs";
import { ACCEPT, MAX_FILES, readAttachment, type Attachment } from "../lib/files";
import { allModels, findModel, PROVIDERS, type Model } from "../lib/models";
import { hasProviderAccess } from "../lib/proxy";
import { chatsStore, createStore, customModelsStore, dayLeft, keysStore, modelUsageStore, settingsStore, uid, useStore, type ChatMsg } from "../lib/store";
import { contextOf, count, est, inputCost, overBudget, requestTokens, usageLabel } from "../lib/usage";
import { download } from "./Templates";

interface Slot {
  id: string;
  model: string;
  messages: ChatMsg[];
}

const MAX = 3;
const DEFAULTS = ["anthropic/claude-sonnet-5-6", "openai/gpt-6.2-sol", "google/gemini-3.8-flash"];
const arenaStore = createStore<{ slots: Slot[] }>("forma.arena", { slots: [] });

const slot = (model: string): Slot => ({ id: uid(), model, messages: [] });

/** Starts with models that already have a key. */
function starters() {
  const keys = keysStore.get();
  const ready = [...DEFAULTS, settingsStore.get().model].filter((id) => hasProviderAccess(id.split("/")[0], keys));
  return [...new Set([...ready, ...DEFAULTS])].slice(0, 2).map(slot);
}

const change = (id: string, patch: (s: Slot) => Partial<Slot>) =>
  arenaStore.set((a) => ({ slots: a.slots.map((s) => (s.id === id ? { ...s, ...patch(s) } : s)) }));
const add = (id: string, msg: ChatMsg) => change(id, (s) => ({ messages: [...s.messages, msg] }));
/** A reply that arrives after the comparison was cleared is dropped. */
const answer = (id: string, question: ChatMsg, reply: ChatMsg) =>
  change(id, (s) => ({ messages: s.messages.includes(question) ? [...s.messages, reply] : s.messages }));

interface Props {
  onOpenModel: (id: string) => void;
  onOpenChat: (id: string) => void;
}

export function Arena({ onOpenModel, onOpenChat }: Props) {
  const { slots } = useStore(arenaStore);
  const custom = useStore(customModelsStore);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const [running, setRunning] = useState<Record<string, boolean>>({});
  const picker = useRef<HTMLInputElement>(null);
  const busy = slots.some((s) => running[s.id]);

  useEffect(() => {
    if (arenaStore.get().slots.length < 2) arenaStore.set({ slots: starters() });
  }, []);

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

  function send() {
    const text = input.trim();
    if ((!text && !files.length) || busy) return;
    setNotice("");
    const keys = keysStore.get();
    const msg: ChatMsg = { role: "user", content: text, ts: Date.now(), files: files.length ? files : undefined };
    let total = 0;
    for (const s of slots) {
      const model = findModel(s.model, custom);
      if (!hasProviderAccess(model.provider, keys)) {
        setNotice(`Add your ${PROVIDERS[model.provider].name} API key to compare ${model.name}.`);
        return onOpenModel(model.id);
      }
      if (dayLeft(model, modelUsageStore.get()) === 0) return setNotice(`The daily request limit for ${model.name} is used up.`);
      const tokens = requestTokens(contextOf(s, msg));
      if (model.ctx && tokens > model.ctx) return setNotice(`This is about ${count(tokens)} tokens, more than ${model.name} can read.`);
      total += inputCost(model, tokens) ?? 0;
    }
    const over = overBudget(total);
    if (over) return setNotice(over);
    slots.forEach((s) => {
      add(s.id, msg);
      run(s.id, findModel(s.model, custom), contextOf(s, msg), (reply) => answer(s.id, msg, reply));
    });
    setInput("");
    setFiles([]);
  }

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
  const fastest = best((m) => m.ms);
  const cheapest = best((m) => m.usage?.cost);

  const remove = (id: string) => {
    stop(id);
    arenaStore.set((a) => ({ slots: a.slots.filter((s) => s.id !== id) }));
  };

  const keep = (s: Slot) => {
    const id = uid();
    chatsStore.set((p) => [{ id, title: (s.messages[0]?.content || "Comparison").slice(0, 48), updated: Date.now(), messages: s.messages }, ...p]);
    settingsStore.set((v) => ({ ...v, model: s.model }));
    onOpenChat(id);
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2 pt-3 md:px-4">
        <h1 className="text-lg font-semibold">Compare models</h1>
        <div className="flex gap-2">
          {slots.length < MAX && (
            <button
              onClick={() => arenaStore.set((a) => ({ slots: [...a.slots, slot(DEFAULTS.find((d) => !a.slots.some((s) => s.model === d)) ?? DEFAULTS[0])] }))}
              className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs transition hover:border-accent"
            >
              <Plus size={13} /> Add model
            </button>
          )}
          <button
            onClick={() => {
              slots.forEach((s) => stop(s.id));
              arenaStore.set((a) => ({ slots: a.slots.map((s) => ({ ...s, messages: [] })) }));
              setNotice("");
            }}
            disabled={!slots.some((s) => s.messages.length)}
            className="rounded-lg border border-line px-3 py-1.5 text-xs transition enabled:hover:border-accent disabled:opacity-40"
          >
            New comparison
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 snap-x snap-mandatory gap-3 overflow-x-auto px-3 md:px-4">
        {slots.map((s, i) => (
          <Column
            key={s.id}
            data={s}
            fastest={i === fastest}
            cheapest={i === cheapest}
            removable={slots.length > 2}
            onRemove={() => remove(s.id)}
            onKeep={() => keep(s)}
            onOpenModel={onOpenModel}
            onPreview={setPreview}
            onRunning={(on) => setRunning((r) => (!!r[s.id] === on ? r : { ...r, [s.id]: on }))}
          />
        ))}
      </div>

      <div className="mx-auto w-full max-w-3xl px-3 py-3">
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
            placeholder={`One prompt for ${slots.length} models`}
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
              <button onClick={() => slots.forEach((s) => stop(s.id))} title="Stop" className="grid h-8 w-8 place-items-center rounded-full bg-line text-ink transition hover:bg-hover">
                <Square size={13} fill="currentColor" />
              </button>
            ) : (
              <button
                onClick={send}
                disabled={!input.trim() && !files.length}
                title="Send"
                className="grid h-8 w-8 place-items-center rounded-full bg-accent text-black transition enabled:hover:scale-105 disabled:opacity-30"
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

      {preview !== null && (
        createPortal(
          <div className="anim-fade text-ink fixed inset-0 z-50 flex flex-col bg-bg">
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
        )
      )}
    </div>
  );
}

interface ColumnProps {
  data: Slot;
  fastest: boolean;
  cheapest: boolean;
  removable: boolean;
  onRemove: () => void;
  onKeep: () => void;
  onOpenModel: (id: string) => void;
  onPreview: (html: string) => void;
  onRunning: (on: boolean) => void;
}

function Column({ data, fastest, cheapest, removable, onRemove, onKeep, onOpenModel, onPreview, onRunning }: ColumnProps) {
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
    <section className="flex w-[84%] shrink-0 snap-center flex-col overflow-hidden rounded-2xl border border-line bg-card/40 md:w-auto md:min-w-0 md:flex-1 md:shrink">
      <div className="flex items-center gap-2 border-b border-line px-2 py-1.5">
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
        {!hasProviderAccess(model.provider, keys) && (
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
        {!data.messages.length && <div className="py-10 text-center text-sm text-mute">The answer from {model.name} appears here.</div>}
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
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{m.content}</div>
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
            <MessageSquare size={12} /> Continue in chat
          </button>
        </div>
      )}
    </section>
  );
}
