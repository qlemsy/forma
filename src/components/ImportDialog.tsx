import { useEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { FileArchive, FolderOpen, FolderUp, LoaderCircle, X } from "lucide-react";
import type { Attachment } from "../lib/files";
import { bundle, fromFolder, fromGitHub, fromZip, preselect, tokensOf, type Source } from "../lib/importProject";
import { keysStore, useStore } from "../lib/store";
import { count } from "../lib/usage";

const button = "inline-flex items-center justify-center gap-2 rounded-lg border border-line px-3 py-2 text-sm transition hover:border-accent disabled:opacity-40";
const canPickFolder = typeof HTMLInputElement !== "undefined" && "webkitdirectory" in HTMLInputElement.prototype;

export function ImportButton({ onAdd }: { onAdd: (a: Attachment) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)} title="Add a project" className="rounded-lg p-1.5 text-mute transition hover:bg-line hover:text-ink">
        <FolderUp size={16} />
      </button>
      {open && <ImportDialog onAdd={onAdd} onClose={() => setOpen(false)} />}
    </>
  );
}

function ImportDialog({ onAdd, onClose }: { onAdd: (a: Attachment) => void; onClose: () => void }) {
  const token = useStore(keysStore).github;
  const [url, setUrl] = useState("");
  const [source, setSource] = useState<Source | null>(null);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [secrets, setSecrets] = useState<string[]>([]);
  const zip = useRef<HTMLInputElement>(null);
  const folder = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const load = async (get: () => Source | Promise<Source>) => {
    setBusy(true);
    setError("");
    try {
      const next = await get();
      if (!next.entries.length) throw new Error("No readable text files were found");
      setSource(next);
      setChosen(preselect(next.entries));
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const fromUrl = (e: FormEvent) => {
    e.preventDefault();
    if (url.trim()) load(() => fromGitHub(url, token));
  };

  const picked = source?.entries.filter((e) => chosen.has(e.path)) ?? [];
  const total = picked.reduce((n, e) => n + tokensOf(e.size), 0);
  const shown = source?.entries.filter((e) => e.path.toLowerCase().includes(filter.toLowerCase())) ?? [];

  const add = async () => {
    setBusy(true);
    setError("");
    try {
      const result = await bundle(source!.name, picked, secrets);
      if (result.attachment) {
        onAdd(result.attachment);
        onClose();
      } else {
        setSecrets((s) => [...s, ...result.secrets]);
        setChosen((c) => new Set([...c].filter((p) => !result.secrets.includes(p))));
      }
    } catch (e) {
      setError((e as Error).message);
    }
    setBusy(false);
  };

  const toggle = (path: string) =>
    setChosen((c) => {
      const next = new Set(c);
      if (!next.delete(path)) next.add(path);
      return next;
    });

  return createPortal(
    <div className="anim-fade fixed inset-0 z-50 flex items-center justify-center bg-bg/90 p-4 text-ink backdrop-blur">
      <div role="dialog" aria-label="Add a project" className="flex max-h-full w-full max-w-lg flex-col rounded-2xl border border-line bg-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Add a project</h2>
          <button onClick={onClose} title="Close" className="rounded-md p-1.5 text-mute hover:bg-line hover:text-ink">
            <X size={17} />
          </button>
        </div>

        {!source ? (
          <div className="space-y-3">
            <form onSubmit={fromUrl} className="flex gap-2">
              <input
                autoFocus
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://github.com/owner/repo"
                aria-label="GitHub repository address"
                className="min-w-0 flex-1 rounded-lg border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-accent"
              />
              <button disabled={busy || !url.trim()} className="rounded-lg bg-accent px-4 text-sm font-semibold text-black disabled:opacity-40">
                Open
              </button>
            </form>
            <div className={`grid gap-2 ${canPickFolder ? "grid-cols-2" : ""}`}>
              <button onClick={() => zip.current?.click()} disabled={busy} className={button}>
                <FileArchive size={15} /> ZIP archive
              </button>
              {canPickFolder && (
                <button onClick={() => folder.current?.click()} disabled={busy} className={button}>
                  <FolderOpen size={15} /> Folder
                </button>
              )}
            </div>
            <input ref={zip} type="file" accept=".zip" hidden onChange={(e) => e.target.files?.[0] && load(() => fromZip(e.target.files![0]))} />
            <input
              ref={(el) => {
                folder.current = el;
                el?.setAttribute("webkitdirectory", "");
              }}
              type="file"
              multiple
              hidden
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                if (files.length) load(() => fromFolder(files));
              }}
            />
            <p className="text-xs text-mute">
              Files are read in your browser and go to the model only with your message. Dependencies, builds, lock files and .env files are left out.
              {!token && " For a private repository, save a GitHub token in Settings first."}
            </p>
          </div>
        ) : (
          <>
            <div className="mb-2 flex items-center gap-2 text-xs">
              <input
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filter files"
                className="min-w-0 flex-1 rounded-lg border border-line bg-panel px-3 py-1.5 outline-none focus:border-accent"
              />
              <button onClick={() => setChosen((c) => new Set([...c, ...shown.map((e) => e.path)]))} className="text-mute hover:text-ink">
                All
              </button>
              <button onClick={() => setChosen((c) => new Set([...c].filter((p) => !shown.some((e) => e.path === p))))} className="text-mute hover:text-ink">
                None
              </button>
            </div>
            {source.note && <p className="mb-2 text-xs text-amber-400">{source.note}</p>}
            <div className="min-h-40 flex-1 overflow-y-auto rounded-xl border border-line bg-panel p-1">
              {shown.slice(0, 600).map((e) => (
                <label key={e.path} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-xs hover:bg-line">
                  <input type="checkbox" checked={chosen.has(e.path)} onChange={() => toggle(e.path)} />
                  <span className="min-w-0 flex-1 truncate font-mono">{e.path}</span>
                  <span className="shrink-0 tabular-nums text-mute">~{count(tokensOf(e.size))}</span>
                </label>
              ))}
              {shown.length > 600 && <div className="px-2 py-1 text-xs text-mute">{shown.length - 600} more. Use the filter to see them.</div>}
              {!shown.length && <div className="px-2 py-3 text-xs text-mute">No files match the filter</div>}
            </div>
            {!!secrets.length && (
              <p role="alert" className="mt-2 text-xs text-amber-400">
                Unticked because they seem to contain a key or password: {secrets.join(", ")}. Press Add to continue without them, or tick them again to send them anyway.
              </p>
            )}
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-xs tabular-nums text-mute">
                {picked.length} of {source.entries.length} files, ~{count(total)} tokens
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => {
                    setSource(null);
                    setSecrets([]);
                    setFilter("");
                    setError("");
                  }}
                  className={button}
                >
                  Back
                </button>
                <button onClick={add} disabled={busy || !picked.length} className="rounded-lg bg-accent px-4 py-2 text-sm font-semibold text-black disabled:opacity-40">
                  Add to chat
                </button>
              </div>
            </div>
          </>
        )}
        {busy && (
          <div role="status" className="mt-3 flex items-center gap-2 text-xs text-mute">
            <LoaderCircle size={13} className="animate-spin text-accent" /> Reading files
          </div>
        )}
        {error && (
          <div role="alert" className="mt-3 text-sm text-red-400">
            {error}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
