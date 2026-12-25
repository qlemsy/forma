import { SaveButton } from "./SaveProject";
import { ImportButton } from "./ImportDialog";
import { useSlash } from "./SlashMenu";
import { expandCommand, titleFor } from "../lib/commands";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Download, ExternalLink, FileText, Paperclip, ShieldCheck, Square, X } from "lucide-react";
import { DeliveryToggle, FileChips } from "./Composer";
import { ContextPill, SpendPill } from "./Spend";
import { clearHistory, compressChat, cutPoint, replyTo, restoreHistory, useChatJob } from "../lib/chatJobs";
import { contextOf, count, inputCost, overBudget, requestTokens, usageLabel, usd, est } from "../lib/usage";
import { Status, WorkedBadge } from "./Status";
import { preconnectProvider } from "../lib/activity";
import { CatHead, Streak } from "./Cat";
import { Orb3D } from "./Orb3D";
import { ModelPill } from "./ModelPicker";
import { Reply } from "./Reply";
import { openSandboxed } from "../lib/project";
import { download } from "../pages/Templates";
import { ACCEPT, MAX_FILES, readAttachment, type Attachment } from "../lib/files";
import { PROVIDERS, findModel } from "../lib/models";
import {
  chatsStore,
  customModelsStore,
  keysStore,
  settingsStore,
  uid,
  modelUsageStore,
  dayLeft,
  useStore,
  type ChatMsg,
} from "../lib/store";
import { TEMPLATES } from "../data/templates";

interface Props {
  chatId: string | null;
  setChatId: (id: string | null) => void;
  onOpenModel: (id: string) => void;
  seed: string | null;
  onSeedUsed: () => void;
  onNavigate: (page: "templates") => void;
  onPrivacy: () => void;
}

export function Chat({ chatId, setChatId, onOpenModel, seed, onSeedUsed, onNavigate, onPrivacy }: Props) {
  const chats = useStore(chatsStore);
  const keys = useStore(keysStore);
  const settings = useStore(settingsStore);
  const custom = useStore(customModelsStore);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const picker = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  const chat = chats.find((c) => c.id === chatId);
  const messages = chat?.messages ?? [];
  const zip = settings.delivery === "zip";
  const model = findModel(settings.model, custom);
  const provider = PROVIDERS[model.provider];
  const job = useChatJob(chatId);
  const busy = !!job;
  const context = useMemo(() => (chat ? requestTokens(contextOf(chat)) : 0), [chat]);
  const skip = chat?.skip ?? 0;
  const slash = useSlash(input, setInput);

  useEffect(() => {
    if (seed) {
      setInput(seed);
      onSeedUsed();
      area.current?.focus();
    }
  }, [seed, onSeedUsed]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, busy]);

  useEffect(() => {
    if (job?.text) bottom.current?.scrollIntoView({ block: "end" });
  }, [job?.text]);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 220) + "px";
  }, [input]);

  useEffect(() => {
    setPreview(null);
    setNotice("");
  }, [chatId]);

  async function addFiles(list: File[]) {
    setNotice("");
    for (const file of list) {
      try {
        const a = await readAttachment(file);
        setFiles((p) => (p.length < MAX_FILES ? [...p, a] : p));
        if (files.length + list.length > MAX_FILES) setNotice(`You can attach up to ${MAX_FILES} files`);
      } catch (e) {
        setNotice((e as Error).message);
      }
    }
  }

  const compress = async () => {
    setNotice("");
    if (!keys[provider.id]) return onOpenModel(model.id);
    const stop = overBudget(inputCost(model, context));
    if (stop) return setNotice(stop);
    const problem = await compressChat(chatId!, model);
    if (problem) setNotice(problem);
  };

  function send() {
    const text = expandCommand(input.trim());
    if ((!text && !files.length) || busy) return;
    setNotice("");
    if (!keys[provider.id]) {
      setNotice(`Add your ${provider.name} API key to continue.`);
      onOpenModel(model.id);
      return;
    }
    const left = dayLeft(model, modelUsageStore.get());
    if (left !== null && left <= 0) return setNotice(`The daily request limit for ${model.name} is used up. Pick another model or wait until tomorrow.`);

    const userMsg: ChatMsg = { role: "user", content: text, ts: Date.now(), files: files.length ? files : undefined };
    const tokens = requestTokens(contextOf(chat ?? { messages: [] }, userMsg));
    if (model.ctx && tokens > model.ctx) return setNotice(`This is about ${count(tokens)} tokens, more than ${model.name} can read. Remove files or compress the chat.`);
    const stop = overBudget(inputCost(model, tokens));
    if (stop) return setNotice(stop);

    let id = chatId;
    if (!id) {
      id = uid();
      const created = { id, title: titleFor(text || files[0].name).slice(0, 48), updated: Date.now(), messages: [userMsg] };
      chatsStore.set((p) => [created, ...p]);
      setChatId(id);
    } else {
      chatsStore.set((p) => p.map((c) => (c.id === id ? { ...c, updated: Date.now(), messages: [...c.messages, userMsg] } : c)));
    }
    setInput("");
    setFiles([]);
    replyTo(id, model);
  }

  const warmUp = () => preconnectProvider(provider.baseUrl);

  const composer = (
    <div className="relative">
      {slash.menu}
      <div className="rounded-2xl border border-line bg-panel shadow-lg shadow-black/30 transition focus-within:border-accent/60">
        <FileChips files={files} model={model} onRemove={(i) => setFiles((p) => p.filter((_, j) => j !== i))} />
        <textarea
          onPaste={(e) => {
            const pasted = Array.from(e.clipboardData.files);
            if (pasted.length) {
              e.preventDefault();
              addFiles(pasted);
            }
          }}
          ref={area}
          onFocus={warmUp}
          value={input}
          rows={2}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (slash.onKeyDown(e)) return;
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          placeholder="Ask a question or describe what to build. Type / for commands"
          className="block w-full resize-none bg-transparent px-4 pt-3.5 text-[15px] outline-none placeholder:text-mute"
        />
        <div className="flex items-center justify-between px-2 pb-2 pt-1">
          <div className="flex min-w-0 items-center gap-1">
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
            <ImportButton onAdd={(a) => (files.length < MAX_FILES ? setFiles((p) => [...p, a]) : setNotice(`You can attach up to ${MAX_FILES} files`))} />
            <ModelPill onOpenModel={onOpenModel} />
          </div>
          {busy ? (
            <button
              onClick={() => job.abort.abort()}
              className="grid h-8 w-8 place-items-center rounded-full bg-line text-ink transition hover:bg-hover"
              title="Stop"
            >
              <Square size={13} fill="currentColor" />
            </button>
          ) : (
            <button
              onClick={send}
              disabled={!input.trim() && !files.length}
              className="grid h-8 w-8 place-items-center rounded-full bg-accent text-black transition enabled:hover:scale-105 disabled:opacity-30"
              title="Send"
            >
              <ArrowUp size={17} />
            </button>
          )}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-mute">
        <DeliveryToggle />
        {context > 0 && (
          <ContextPill
            tokens={context}
            cost={inputCost(model, context)}
            canTrim={!!chat && cutPoint(chat) !== null}
            busy={busy}
            onCompress={compress}
            onClear={() => clearHistory(chat!)}
          />
        )}
        <SpendPill />
      </div>
      {notice && <div className="mt-2 text-center text-xs text-amber-400">{notice}</div>}
    </div>
  );

  const chatMode = messages.length > 0;
  const ease = "cubic-bezier(0.22,0.8,0.2,1)";
  const dur = "0.95s";

  return (
    <div className="relative flex h-full">
      <SaveButton className={preview !== null ? "right-3 md:right-[calc(46%+0.75rem)]" : "right-3"} />
      <div className="flex min-w-0 flex-1 flex-col overflow-y-auto px-4 pt-12 [justify-content:safe_center]">
        <div
          aria-hidden={chatMode}
          className="shrink-0 overflow-hidden"
          style={{
            maxHeight: chatMode ? 0 : 560,
            opacity: chatMode ? 0 : 1,
            transform: chatMode ? "translateY(-40px) scale(0.9)" : "none",
            filter: chatMode ? "blur(10px)" : "none",
            transition: `max-height ${dur} ${ease}, opacity 0.5s ease, transform ${dur} ${ease}, filter 0.6s ease`,
          }}
        >
          <div className="flex flex-col items-center pb-14 pt-4">
            <div className="md:hidden">
              <Streak size={38} />
            </div>
            <div className="relative mt-1 w-full max-w-lg">
              <Orb3D color={provider.color} busy={busy} className="h-[230px] w-full sm:h-[290px]" />
              <div className="-mt-2 text-center text-xs text-mute">
                <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full" style={{ background: provider.color }} />
                {model.name}
              </div>
            </div>
            <h1 className="mt-3 text-center text-3xl font-semibold tracking-tight md:text-4xl">What shall we build?</h1>
          </div>
        </div>

        <div className="min-h-0 overflow-y-auto" style={{ flexGrow: chatMode ? 1 : 0, flexBasis: 0, transition: `flex-grow ${dur} ${ease}` }}>
          <div className="mx-auto max-w-3xl space-y-6 py-6">
            {messages.map((m, i) => (
              <Fragment key={i}>
              {skip > 0 && i === skip && <Trimmed summary={chat!.summary} onRestore={() => restoreHistory(chat!.id)} busy={busy} />}
              {m.role === "user" ? (
                <div className="anim-send flex justify-end">
                  <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-card px-4 py-2.5 text-[15px]">
                    {m.files?.map((f, j) =>
                      f.kind === "image" && f.data ? (
                        <img key={j} src={`data:${f.mime};base64,${f.data}`} alt={f.name} className="mb-2 max-h-52 rounded-lg" />
                      ) : (
                        <div key={j} className="mb-1 flex items-center gap-1.5 text-xs text-mute">
                          <FileText size={13} /> {f.name}
                        </div>
                      ),
                    )}
                    {m.content.length > 1500 ? m.content.slice(0, 1500) + "…" : m.content}
                  </div>
                </div>
              ) : (
                <div className="anim-up">
                  <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-mute">
                    <CatHead size={18} />
                    <span>{m.model}</span>
                    {m.ms !== undefined && <WorkedBadge ts={m.ts} ms={m.ms} />}
                  </div>
                  {m.error ? (
                    <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{m.content}</div>
                  ) : (
                    <Reply text={m.content} title={chat!.title} model={m.model} zip={zip} onPreview={setPreview} />
                  )}
                  {m.usage && <div className="mt-1.5 text-[11px] tabular-nums text-mute">{usageLabel(m.usage)}</div>}
                </div>
              )}
              </Fragment>
            ))}
            {job?.kind === "reply" && job.text && (
              <div>
                <div className="mb-1 flex items-center gap-2 text-xs text-mute">
                  <CatHead size={18} />
                  {job.activity.model}
                </div>
                <Reply text={job.text} title={chat?.title ?? ""} zip={zip} live onPreview={setPreview} />
                <div className="mt-2">
                  <Status since={job.since} request={messages[messages.length - 1]?.content ?? ""} text={job.text} activity={job.activity} />
                </div>
              </div>
            )}
            {job && !job.text && (
              <div className="anim-pop flex items-start gap-3" style={{ animationDelay: "0.15s" }}>
                <Orb3D color={provider.color} busy className="h-16 w-16 shrink-0" />
                <div className="min-w-0 pt-3">
                  {job.kind === "compress" ? (
                    <span className="shimmer text-sm">Compressing the chat</span>
                  ) : (
                    <Status since={job.since} request={messages[messages.length - 1]?.content ?? ""} text="" activity={job.activity} />
                  )}
                </div>
              </div>
            )}
            {job && (
              <div className="text-[11px] tabular-nums text-mute">
                ~{count(job.input)} in · ~{count(est(job.text))} out
                {inputCost(model, job.input) !== null && ` · ≈ ${usd((job.input * model.priceIn + est(job.text) * model.priceOut) / 1e6)}`}
              </div>
            )}
            <div ref={bottom} />
          </div>
        </div>

        <div className="relative mx-auto w-full shrink-0 pb-4" style={{ maxWidth: chatMode ? 768 : 672, transition: `max-width ${dur} ${ease}` }}>
          <div
            className="pointer-events-none absolute -top-[42px] left-6"
            style={{
              opacity: chatMode ? 0 : 1,
              transform: chatMode ? "translateY(14px)" : "none",
              transition: "opacity 0.3s ease, transform 0.5s ease",
            }}
          >
            <CatHead size={56} paws />
          </div>
          {composer}
        </div>

        <div
          aria-hidden={chatMode}
          className="shrink-0 overflow-hidden"
          style={{
            maxHeight: chatMode ? 0 : 440,
            opacity: chatMode ? 0 : 1,
            transition: `max-height 0.6s ${ease}, opacity 0.3s ease`,
          }}
        >
          <div className="mx-auto w-full max-w-2xl pb-8">
            <button onClick={onPrivacy} tabIndex={chatMode ? -1 : 0} className="mx-auto mb-6 mt-1 flex items-center gap-1.5 text-xs text-mute transition hover:text-ink">
              <ShieldCheck size={14} className="shrink-0 text-accent" />
              <span>
                Keys are saved only in this browser. <span className="underline underline-offset-2">Details</span>
              </span>
            </button>
            <div className="mb-3 flex items-center gap-3">
              <span className="text-sm font-semibold">Start from a template</span>
              <button
                onClick={() => onNavigate("templates")}
                className="rounded-lg border border-line px-2.5 py-1 text-xs transition hover:border-accent hover:text-accent"
              >
                All templates
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {TEMPLATES.slice(0, 4).map((t) => (
                <button
                  key={t.id}
                  onClick={() => onNavigate("templates")}
                  className="group overflow-hidden rounded-xl border border-line bg-card text-left transition hover:-translate-y-0.5 hover:border-accent/60"
                >
                  <div
                    className="h-16 transition group-hover:scale-105"
                    style={{ background: `${t.cover ? `url(${t.cover}) center/cover, ` : ""}linear-gradient(135deg, ${t.colors[0]}, ${t.colors[1]})` }}
                  />
                  <div className="truncate px-2.5 py-2 text-xs font-medium">{t.title}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {preview !== null && (
        <div className="anim-fade fixed inset-0 z-50 flex flex-col border-l border-line bg-panel md:static md:z-auto md:w-[46%] md:shrink-0">
          <div className="flex items-center justify-between border-b border-line py-2 pl-14 pr-3 md:pl-3">
            <span className="text-sm font-medium">Preview</span>
            <div className="flex items-center gap-1">
              <button onClick={() => download("preview.html", preview)} className="rounded-md p-1.5 text-mute transition hover:bg-line hover:text-ink" title="Download .html">
                <Download size={15} />
              </button>
              <button
                onClick={() => openSandboxed(preview)}
                className="rounded-md p-1.5 text-mute transition hover:bg-line hover:text-ink"
                title="Open in new tab"
              >
                <ExternalLink size={15} />
              </button>
              <button onClick={() => setPreview(null)} className="rounded-md p-1.5 text-mute transition hover:bg-line hover:text-ink">
                <X size={16} />
              </button>
            </div>
          </div>
          <iframe title="preview" srcDoc={preview} sandbox="allow-scripts allow-forms allow-modals" className="h-full w-full bg-white" />
        </div>
      )}
    </div>
  );
}

function Trimmed({ summary, busy, onRestore }: { summary?: string; busy: boolean; onRestore: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="text-center text-xs text-mute">
      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        {summary ? "Messages above are sent as a summary" : "Messages above are not sent to the model"}
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="mt-1 flex justify-center gap-3">
        {summary && (
          <button onClick={() => setOpen((v) => !v)} className="underline underline-offset-2 hover:text-ink">
            {open ? "Hide summary" : "View summary"}
          </button>
        )}
        <button onClick={onRestore} disabled={busy} className="underline underline-offset-2 hover:text-ink disabled:opacity-40">
          Undo
        </button>
      </div>
      {open && summary && <div className="mt-2 max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-card p-3 text-left">{summary}</div>}
    </div>
  );
}
