import { useEffect, useRef, useState } from "react";
import { ArrowUp, Box, Check, ChevronDown, CodeXml, Paperclip, Square } from "lucide-react";
import { FileChips } from "./Composer";
import { SpendPill } from "./Spend";
import { inputCost, overBudget, requestTokens, usageLabel } from "../lib/usage";
import { CatHead } from "./Cat";
import { FalKeyDialog } from "./Dialogs";
import { ModelPill } from "./ModelPicker";
import { SaveButton } from "./SaveProject";
import { ImportButton } from "./ImportDialog";
import { VoiceButton } from "./VoiceButton";
import { useSlash } from "./SlashMenu";
import { expandCommand } from "../lib/commands";
import { preconnectProvider } from "../lib/activity";
import { Workspace } from "./Workspace";
import { codeHistory, generate3D, generateCode, MESH_MODELS, useJob, type MeshModel } from "../lib/aiService";
import { ACCEPT, MAX_FILES, readAttachment, type Attachment } from "../lib/files";
import { findModel, PROVIDERS } from "../lib/models";
import { hasProviderAccess } from "../lib/proxy";
import { versions } from "../lib/project";
import { chatsStore, customModelsStore, dayLeft, keysStore, modelUsageStore, settingsStore, useStore, type Project } from "../lib/store";

type Mode = "code" | "mesh";
type Chip = { label: string; text: string; mode: Mode };

const chip = (label: string, text: string, mode: Mode = "code"): Chip => ({ label, text, mode });
const SWORD = chip("Low-poly Sword (.glb)", "A low-poly sword with a leather grip and a golden crossguard", "mesh");

const CHIPS: Record<Project["kind"], Chip[]> = {
  Game: [
    chip("3D Cube Runner", "A 3D cube runner with Three.js: the cube runs forward, I dodge obstacles left and right, speed grows, neon style"),
    chip("Pixel Platformer", "A pixel art platformer: run, jump, collect coins, avoid spikes, three levels"),
    chip("Space Shooter", "A space shooter: move the ship, shoot asteroids and enemies, lives and a boss"),
    SWORD,
  ],
  Website: [
    chip("Portfolio", "A dark minimal portfolio website with projects, about and contact sections"),
    chip("Coffee shop", "A website for a small coffee shop with a menu, photos and opening hours"),
    chip("Landing page", "A landing page for a mobile app with features, pricing and a sign-up form"),
  ],
  App: [
    chip("To-do app", "A to-do app with categories, due dates and saved tasks"),
    chip("Habit tracker", "A habit tracker with daily checkmarks and streaks"),
    chip("Calculator", "A calculator with history and keyboard support"),
  ],
  "3D model": [SWORD, chip("Sci-fi Crate", "A sci-fi cargo crate with glowing blue lines", "mesh"), chip("Treasure Chest", "A low-poly wooden treasure chest with gold trim", "mesh")],
  Other: [chip("Animation", "An animated night sky that reacts to the mouse"), chip("Quiz", "A quiz with ten questions and a score"), SWORD],
};

function MeshPill({ model, onPick, needsKey, onKey }: { model: MeshModel; onPick: (m: MeshModel) => void; needsKey: boolean; onKey: () => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);

  return (
    <div ref={box} className="relative flex min-w-0 items-center gap-1">
      <button onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition hover:bg-line">
        <span className="h-2 w-2 rounded-full bg-[#ec4899]" />
        <span className="truncate">{MESH_MODELS.find((m) => m.id === model)!.name}</span>
        <ChevronDown size={14} className={`text-mute transition ${open ? "rotate-180" : ""}`} />
      </button>
      {needsKey && (
        <button onClick={onKey} className="whitespace-nowrap rounded bg-amber-500/15 px-1.5 text-[10px] text-amber-400">
          key needed
        </button>
      )}
      {open && (
        <div className="anim-pop absolute bottom-full left-0 z-30 mb-2 w-64 rounded-xl border border-line bg-panel p-1.5 shadow-2xl shadow-black/60">
          {MESH_MODELS.map((m) => (
            <button
              key={m.id}
              onClick={() => {
                onPick(m.id);
                setOpen(false);
                if (needsKey) onKey();
              }}
              className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-line ${m.id === model ? "bg-line" : ""}`}
            >
              <span>
                <span className="block font-mono text-xs">{m.id}</span>
                <span className="block text-[11px] text-mute">{m.note}</span>
              </span>
              {m.id === model && <Check size={14} className="shrink-0 text-accent" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Studio({ chatId, onOpenModel }: { chatId: string; onOpenModel: (id: string) => void }) {
  const chat = useStore(chatsStore).find((c) => c.id === chatId)!;
  const project = chat.project!;
  const keys = useStore(keysStore);
  const settings = useStore(settingsStore);
  const custom = useStore(customModelsStore);
  const job = useJob(chatId);
  const game = project.kind === "Game" || project.kind === "3D model";
  const model = findModel(game ? settings.gameModel : settings.buildModel, custom);
  const provider = PROVIDERS[model.provider];
  const list = versions(chat.messages);
  const last = chat.messages[chat.messages.length - 1];

  const [mode, setMode] = useState<Mode>(last ? (last.mesh ? "mesh" : "code") : project.kind === "3D model" ? "mesh" : "code");
  const [mesh, setMesh] = useState<MeshModel>(MESH_MODELS[0].id);
  const [input, setInput] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [notice, setNotice] = useState("");
  const [index, setIndex] = useState(list.length - 1);
  const [askKey, setAskKey] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const running = Boolean(job?.running);
  const slash = useSlash(input, setInput);
  const started = running || chat.messages.length > 0;

  useEffect(() => setIndex(list.length - 1), [list.length]);
  useEffect(() => {
    if (job && !job.running && (job.error || (job.abort.signal.aborted && !job.partial))) setInput((v) => v || job.prompt);
  }, [job?.error, job?.running]);
  useEffect(() => {
    const el = area.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = Math.min(el.scrollHeight, 160) + "px";
  }, [input]);

  async function addFiles(added: File[]) {
    setNotice("");
    for (const file of added) {
      try {
        const a = await readAttachment(file);
        setFiles((p) => (p.length < MAX_FILES ? [...p, a] : p));
      } catch (e) {
        setNotice((e as Error).message);
      }
    }
  }

  function send() {
    const text = expandCommand(input.trim());
    if (running || (!text && !files.length)) return;
    setNotice("");
    if (mode === "mesh") {
      if (!keys.fal) return setAskKey(true);
      const image = files.find((f) => f.kind === "image" && f.data);
      if (files.length && !image) return setNotice("For a 3D asset attach an image, or remove the file.");
      generate3D(chatId, text || image!.name, mesh, image && `data:${image.mime};base64,${image.data}`);
    } else {
      if (!hasProviderAccess(provider.id, keys)) {
        setNotice(`Add your ${provider.name} API key to continue.`);
        return onOpenModel(model.id);
      }
      const left = dayLeft(model, modelUsageStore.get());
      if (left !== null && left <= 0) return setNotice(`The daily request limit for ${model.name} is used up. Pick another model or wait until tomorrow.`);
      const stop = overBudget(inputCost(model, requestTokens(codeHistory([...chat.messages, { role: "user", content: text, files, ts: Date.now() }]))));
      if (stop) return setNotice(stop);
      generateCode(chatId, text, files, model);
    }
    setInput("");
    setFiles([]);
  }

  const reply = last?.role === "assistant" && !last.mesh && !last.content.startsWith("```html") ? last.content : "";
  const cut = list[index]?.type === "code" && !running && /^<(!doctype|html)/i.test(list[index].value) && !/<\/html>\s*$/i.test(list[index].value);

  return (
    <div className="relative h-full">
      <SaveButton className="right-3" />
      <div className="flex h-full flex-col overflow-y-auto px-3 pb-3 pt-14 md:px-6">
        <div className={`mx-auto flex min-h-0 w-full flex-1 flex-col gap-2 ${started ? "max-w-5xl" : "max-w-2xl justify-center"}`}>
          {started ? (
            <>
              <div className="truncate text-sm">
                <span className="font-semibold">{project.name}</span>
                <span className="text-mute"> · {project.kind}</span>
              </div>
              <Workspace project={project} list={list} index={index} onIndex={setIndex} job={job} />
            </>
          ) : (
            <div className="flex flex-col items-center pb-10 text-center">
              <CodeXml size={34} className="text-accent" />
              <h1 className="mt-3 max-w-xl break-words text-3xl font-semibold tracking-tight md:text-4xl">{project.name}</h1>
              <div className="mt-2 text-sm text-mute">{project.kind}</div>
            </div>
          )}

          {job?.error && !running && <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{job.error}</div>}
          {reply && !running && (
            <div className="max-h-28 overflow-y-auto whitespace-pre-wrap rounded-xl border border-line bg-card px-3 py-2 text-sm">
              {reply}
              {last?.usage && <div className="mt-1 text-[11px] text-mute">{usageLabel(last.usage)}</div>}
            </div>
          )}
          {cut && <div className="text-center text-xs text-amber-400">The code looks cut off. Ask for a shorter version or pick another model.</div>}

          <div className="shrink-0">
            {!started && (
              <div className="mb-10 flex flex-wrap justify-center gap-2">
                {CHIPS[project.kind].map((c) => (
                  <button
                    key={c.label}
                    onClick={() => {
                      setInput(c.text);
                      setMode(c.mode);
                      area.current?.focus();
                    }}
                    className="rounded-full border border-line bg-card/60 px-3 py-1 text-xs text-mute transition hover:border-accent/60 hover:text-ink"
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            )}
            <div className="mb-2 flex justify-center">
              <div className="flex rounded-full border border-line bg-panel p-0.5">
                {(
                  [
                    ["code", <CodeXml size={13} />, game ? "Game Code" : project.kind === "Other" ? "Code" : `${project.kind} Code`],
                    ["mesh", <Box size={13} />, "3D Asset"],
                  ] as const
                ).map(([id, icon, label]) => (
                  <button
                    key={id}
                    aria-pressed={mode === id}
                    onClick={() => {
                      setMode(id);
                      setNotice("");
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs transition ${mode === id ? "bg-line text-ink" : "text-mute hover:text-ink"}`}
                  >
                    {icon} {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              {!started && (
                <div className="pointer-events-none absolute -top-[42px] left-6">
                  <CatHead size={56} paws />
                </div>
              )}
              <div className="relative rounded-2xl border border-line bg-panel shadow-lg shadow-black/30 transition focus-within:border-accent/60">
                {slash.menu}
                <FileChips files={files} model={mode === "code" ? model : undefined} onRemove={(i) => setFiles((p) => p.filter((_, j) => j !== i))} />
                <textarea
                  ref={area}
                  onFocus={() => preconnectProvider(provider.baseUrl)}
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
                    if (slash.onKeyDown(e)) return;
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      send();
                    }
                  }}
                  placeholder={mode === "mesh" ? "Describe a 3D model: low-poly sword, sci-fi crate..." : game ? "Describe your game: mechanics, style, controls..." : "Describe your project: what it does, style, sections..."}
                  className="block w-full resize-none bg-transparent px-4 pt-3.5 text-base outline-none placeholder:text-mute"
                />
                <div className="flex items-center justify-between px-2 pb-2 pt-1">
                  <div className="flex min-w-0 items-center gap-1">
                    <input
                      ref={picker}
                      type="file"
                      multiple
                      accept={mode === "mesh" ? "image/*" : ACCEPT}
                      className="hidden"
                      onChange={(e) => {
                        addFiles(Array.from(e.target.files ?? []));
                        e.target.value = "";
                      }}
                    />
                    <button onClick={() => picker.current?.click()} title="Attach files" className="rounded-lg p-1.5 text-mute transition hover:bg-line hover:text-ink">
                      <Paperclip size={16} />
                    </button>
                    {mode === "code" && (
                      <ImportButton onAdd={(a) => (files.length < MAX_FILES ? setFiles((p) => [...p, a]) : setNotice(`You can attach up to ${MAX_FILES} files`))} />
                    )}
                    <VoiceButton
                      disabled={running}
                      onText={(transcript, isFinal) => {
                        if (isFinal) setInput((prev) => (prev ? `${prev.trimEnd()} ${transcript}` : transcript));
                      }}
                    />
                    {mode === "mesh" ? (
                      <MeshPill model={mesh} onPick={setMesh} needsKey={!keys.fal} onKey={() => setAskKey(true)} />
                    ) : (
                      <ModelPill onOpenModel={onOpenModel} scope={game ? "game" : "build"} />
                    )}
                  </div>
                  {running ? (
                    <button onClick={() => job!.abort.abort()} className="grid h-8 w-8 place-items-center rounded-full bg-line text-ink transition hover:bg-hover" title="Stop">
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
            </div>
            <div className="mt-2 flex justify-center text-xs text-mute">
              <SpendPill />
            </div>
            {notice && <div className="mt-2 text-center text-xs text-amber-400">{notice}</div>}
          </div>
        </div>
      </div>
      {askKey && <FalKeyDialog onClose={() => setAskKey(false)} />}
    </div>
  );
}
