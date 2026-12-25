import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import JSZip from "jszip";
import type { Post } from "../data/published";
import type { PostFile } from "../lib/posts";
import { highlight } from "../lib/markdown";
import { download } from "../pages/Templates";

interface Entry {
  name: string;
  bytes: () => Promise<Uint8Array<ArrayBuffer>>;
}

const IMAGE: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml" };
const TEXT = /\.(txt|md|csv|json|xml|ya?ml|html?|css|jsx?|tsx?|py|java|c|cpp|h|cs|go|rs|php|rb|lua|sql|sh|bat|ps1|ini|toml|log)$/i;
const LIMIT = 4 * 1024 * 1024;

const ext = (n: string) => n.split(".").pop()!.toLowerCase();
const fromBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const decode = (b: Uint8Array) => new TextDecoder().decode(b);

async function unpack(files: PostFile[]): Promise<Entry[]> {
  const out: Entry[] = [];
  for (const f of files) {
    if (ext(f.name) !== "zip") {
      out.push({ name: f.name, bytes: async () => fromBase64(f.data) });
      continue;
    }
    const zip = await JSZip.loadAsync(fromBase64(f.data));
    Object.values(zip.files)
      .filter((z) => !z.dir)
      .slice(0, 200)
      .forEach((z) => out.push({ name: z.name, bytes: async () => (await z.async("uint8array")) as Uint8Array<ArrayBuffer> }));
  }
  return out;
}

const dataUrl = (b: Uint8Array<ArrayBuffer>, type: string) =>
  new Promise<string>((resolve) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.readAsDataURL(new Blob([b], { type }));
  });

async function buildPage(page: Entry, entries: Entry[]) {
  const doc = new DOMParser().parseFromString(decode(await page.bytes()), "text/html");
  const find = (ref: string | null) => {
    if (!ref || /^([a-z]+:|\/\/|#)/i.test(ref)) return;
    const path = new URL(ref, `http://x/${page.name}`).pathname.slice(1);
    return entries.find((e) => e.name === decodeURIComponent(path));
  };
  for (const el of doc.querySelectorAll('link[rel="stylesheet"]')) {
    const file = find(el.getAttribute("href"));
    if (!file) continue;
    const style = doc.createElement("style");
    style.textContent = decode(await file.bytes());
    el.replaceWith(style);
  }
  for (const el of doc.querySelectorAll("script[src]")) {
    const file = find(el.getAttribute("src"));
    if (!file) continue;
    el.setAttribute("src", await dataUrl(await file.bytes(), "text/javascript"));
  }
  for (const el of doc.querySelectorAll("img[src]")) {
    const file = find(el.getAttribute("src"));
    if (file) el.setAttribute("src", await dataUrl(await file.bytes(), IMAGE[ext(file.name)] ?? ""));
  }
  return `<!doctype html>\n${doc.documentElement.outerHTML}`;
}

type View = { kind: "page" | "image" | "code" | "none"; value: string };

async function view(entry: Entry, entries: Entry[]): Promise<View> {
  const e = ext(entry.name);
  if (e === "html" || e === "htm") return { kind: "page", value: await buildPage(entry, entries) };
  if (IMAGE[e]) return { kind: "image", value: await dataUrl(await entry.bytes(), IMAGE[e]) };
  if (TEXT.test(entry.name)) {
    const b = await entry.bytes();
    if (b.length <= LIMIT) return { kind: "code", value: highlight(decode(b), e === "js" ? "javascript" : e === "ts" ? "typescript" : e === "py" ? "python" : e) };
  }
  return { kind: "none", value: "" };
}

export function Review({ post, onClose }: { post: Post; onClose: () => void }) {
  const [files, setFiles] = useState<PostFile[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [active, setActive] = useState<Entry | null>(null);
  const [shown, setShown] = useState<View | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.resolve(post.files ?? [])
      .then(async (f) => {
        const list = await unpack(f);
        setFiles(f);
        setEntries(list);
        setActive(list.find((e) => /(^|\/)index\.html?$/i.test(e.name)) ?? list.find((e) => /\.html?$/i.test(e.name)) ?? list[0] ?? null);
      })
      .catch((e: Error) => setError(e.message));
  }, [post]);

  useEffect(() => {
    if (!active) return;
    let stale = false;
    setShown(null);
    view(active, entries).then(
      (v) => !stale && setShown(v),
      () => !stale && setShown({ kind: "none", value: "" }),
    );
    return () => {
      stale = true;
    };
  }, [active, entries]);

  const save = (name: string, data: Uint8Array<ArrayBuffer> | Blob) => download(name, data, "application/octet-stream");

  const saveAll = async () => {
    if (files.length === 1) return save(files[0].name, fromBase64(files[0].data));
    const zip = new JSZip();
    files.forEach((f) => zip.file(f.name, f.data, { base64: true }));
    save(`${post.title.replace(/[^\p{L}\p{N} _-]/gu, "") || "project"}.zip`, await zip.generateAsync({ type: "blob" }));
  };

  return (
    createPortal(
      <div className="anim-fade text-ink fixed inset-0 z-50 flex flex-col bg-bg">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <div>
            <div className="font-semibold">{post.title}</div>
            <div className="text-xs text-mute">{post.date} · Check files from other people before running them</div>
          </div>
          <div className="flex items-center gap-2">
            {active && (
              <button onClick={async () => save(active.name.split("/").pop()!, await active.bytes())} className="rounded-md px-2 py-1 text-xs text-mute hover:bg-line hover:text-ink">
                Download file
              </button>
            )}
            {files.length > 0 && (
              <button onClick={saveAll} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-black">
                <Download size={13} /> Download project
              </button>
            )}
            <button onClick={onClose} title="Close" className="rounded-md p-1.5 text-mute hover:bg-line hover:text-ink">
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          {entries.length > 1 && (
            <div className="max-h-32 shrink-0 overflow-auto border-line p-2 md:max-h-none md:w-56 md:border-r">
              {entries.map((e) => (
                <button
                  key={e.name}
                  onClick={() => setActive(e)}
                  className={`block w-full truncate rounded-lg px-2.5 py-1.5 text-left text-xs transition ${active === e ? "bg-card text-ink" : "text-mute hover:text-ink"}`}
                >
                  {e.name}
                </button>
              ))}
            </div>
          )}
          <div className="min-h-0 min-w-0 flex-1 overflow-auto p-3">
            {!shown && <div className="py-16 text-center text-mute">{error || "Loading..."}</div>}
            {shown?.kind === "page" && <iframe title="preview" srcDoc={shown.value} sandbox="allow-scripts allow-forms" className="anim-fade h-full w-full rounded-xl border border-line bg-white" />}
            {shown?.kind === "image" && <img src={shown.value} alt="" className="anim-fade mx-auto max-h-full" />}
            {shown?.kind === "code" && (
              <pre className="anim-fade rounded-xl border border-line bg-[#0b0b0c] p-3 font-mono text-[12.5px] leading-relaxed">
                <code className="hljs" dangerouslySetInnerHTML={{ __html: shown.value }} />
              </pre>
            )}
            {shown?.kind === "none" && <div className="py-16 text-center text-mute">No preview for this file type. Download it to open.</div>}
          </div>
        </div>
      </div>,
      document.body,
    )
  );
}
