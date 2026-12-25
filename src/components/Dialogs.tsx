import { createPortal } from "react-dom";
import { useState, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { uploadToGitHub } from "../lib/github";
import { fileName } from "../lib/project";
import { keysStore, useStore } from "../lib/store";

const field = "w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-accent";
const button = "w-full rounded-lg bg-accent py-2 text-sm font-semibold text-black disabled:opacity-40";

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    createPortal(
      <div className="anim-fade text-ink fixed inset-0 z-50 flex items-center justify-center bg-bg/90 p-4 backdrop-blur">
        <div className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl border border-line bg-card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">{title}</h2>
            <button onClick={onClose} title="Close" className="rounded-md p-1.5 text-mute hover:bg-line hover:text-ink">
              <X size={17} />
            </button>
          </div>
          {children}
        </div>
      </div>,
      document.body,
    )
  );
}

export function FalKeyDialog({ onClose }: { onClose: () => void }) {
  const [key, setKey] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!key.trim()) return;
    keysStore.set((k) => ({ ...k, fal: key.trim() }));
    onClose();
  };
  return (
    <Dialog title="fal.ai API key" onClose={onClose}>
      <form onSubmit={submit} className="space-y-3">
        <input autoFocus type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder="fal key" className={field} />
        <div className="text-xs text-mute">
          Stored only in this browser.{" "}
          <a href="https://fal.ai/dashboard/keys" target="_blank" rel="noreferrer" className="text-accent">
            Get a key
          </a>
        </div>
        <button disabled={!key.trim()} className={button}>
          Save
        </button>
      </form>
    </Dialog>
  );
}

export function GitHubDialog({ title, getFiles, onClose }: { title: string; getFiles: () => Promise<Record<string, string | Uint8Array>>; onClose: () => void }) {
  const saved = useStore(keysStore).github;
  const [token, setToken] = useState("");
  const [name, setName] = useState(() => fileName(title).replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "") || "forma-project");
  const [isPublic, setPublic] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");
  const scope = isPublic ? "public_repo" : "repo";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const key = saved || token.trim();
    if (!key || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      setUrl(await uploadToGitHub(key, name.trim(), !isPublic, await getFiles()));
      keysStore.set((k) => ({ ...k, github: key }));
    } catch (err) {
      setError(err instanceof TypeError ? "Network error: could not reach GitHub." : (err as Error).message);
    }
    setBusy(false);
  };

  return (
    <Dialog title="Upload to GitHub" onClose={onClose}>
      {url ? (
        <p className="text-sm text-mute">
          Uploaded:{" "}
          <a href={url} target="_blank" rel="noreferrer" className="break-all text-accent">
            {url}
          </a>
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          {saved ? (
            <button type="button" onClick={() => keysStore.set(({ github: _, ...k }) => k)} className="text-xs text-mute underline">
              Use another GitHub token
            </button>
          ) : (
            <>
              <input type="password" autoComplete="off" value={token} onChange={(e) => setToken(e.target.value)} placeholder="GitHub token (ghp_…)" className={field} />
              <a href={`https://github.com/settings/tokens/new?scopes=${scope}&description=Forma`} target="_blank" rel="noreferrer" className="block text-xs text-accent">
                Create a token with the “{scope}” scope
              </a>
              <p className="text-xs text-mute">{isPublic ? "This scope cannot open your private repositories." : "For a public repository, tick the box below to ask for less access."}</p>
            </>
          )}
          <input value={name} onChange={(e) => setName(e.target.value.replace(/[^A-Za-z0-9._-]/g, "-"))} maxLength={90} placeholder="Repository name" className={field} />
          <label className="flex items-center gap-2 text-sm text-mute">
            <input type="checkbox" checked={isPublic} onChange={(e) => setPublic(e.target.checked)} />
            Public (needed for GitHub Pages on a free account)
          </label>
          {error && <div className="text-sm text-red-400">{error}</div>}
          <button disabled={busy || !name.trim() || !(saved || token.trim())} className={button}>
            {busy ? "Uploading..." : "Create repository and upload"}
          </button>
        </form>
      )}
    </Dialog>
  );
}
