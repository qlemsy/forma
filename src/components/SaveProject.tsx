import { createPortal } from "react-dom";
import { useState, type ChangeEvent, type FormEvent } from "react";
import { Bookmark, Upload, X } from "lucide-react";
import type { Post } from "../data/published";
import { MAX_BYTES, savePost, type PostFile } from "../lib/posts";

const field = "w-full rounded-lg border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-accent";

async function shrink(file: File): Promise<string> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1200 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.8);
}

const sizeOf = (data: string) => Math.floor((data.length * 3) / 4);

export function SaveDialog({ post, onClose }: { post?: Post; onClose: () => void }) {
  const [f, setF] = useState({ title: post?.title ?? "", url: post?.url ?? "", desc: post?.desc ?? "" });
  const [image, setImage] = useState(post?.image ?? "");
  const [error, setError] = useState("");
  const [files, setFiles] = useState<(PostFile & { size: number })[]>(() => (post?.files ?? []).map((x) => ({ ...x, size: sizeOf(x.data) })));
  const [done, setDone] = useState(false);

  const bind = (k: keyof typeof f) => ({
    value: f[k],
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setF((p) => ({ ...p, [k]: e.target.value }));
      setError("");
    },
  });

  const pick = async (file?: File) => {
    if (!file) return;
    try {
      setImage(await shrink(file));
      setError("");
    } catch {
      setError("This file is not a readable image");
    }
  };

  const addFiles = async (list: File[]) => {
    setError("");
    const next = [...files];
    for (const file of list) {
      if (file.type.startsWith("video/")) return setError("Video files are not supported");
      if (next.length >= 10) return setError("Up to 10 files. Put more into one .zip");
      if (next.reduce((n, x) => n + x.size, file.size) > MAX_BYTES) return setError("Project files must be under 2 MB in total");
      const data = await new Promise<string>((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
        r.onerror = () => reject(r.error);
        r.readAsDataURL(file);
      }).catch(() => null);
      if (data === null) return setError(`Could not read ${file.name}`);
      next.push({ name: file.name, data, size: file.size });
      setFiles([...next]);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const url = f.url.trim();
    if (!f.title.trim()) return setError("Add a title");
    if (url && !/^https?:\/\/\S+\.\S+$/.test(url)) return setError("The link must start with http:// or https://");
    try {
      savePost({ title: f.title.trim(), url: url || undefined, desc: f.desc.trim(), image: image || undefined, files: files.map(({ name, data }) => ({ name, data })) }, post?.id);
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    createPortal(
      <div className="anim-fade text-ink fixed inset-0 z-50 flex items-center justify-center bg-bg/90 p-4 backdrop-blur">
        <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-card p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">{post ? "Edit project" : "Save project"}</h2>
            <button onClick={onClose} title="Close" className="rounded-md p-1.5 text-mute hover:bg-line hover:text-ink">
              <X size={18} />
            </button>
          </div>
          {done ? (
            <p className="text-sm text-mute">Saved to Favorites in this browser.</p>
          ) : (
            <form onSubmit={submit} noValidate className="space-y-3">
              <input {...bind("title")} maxLength={100} placeholder="Title" className={field} />
              <input {...bind("url")} maxLength={300} type="url" placeholder="Link (optional)" className={field} />
              <label className="flex cursor-pointer items-center gap-2 text-sm text-mute hover:text-ink">
                <Upload size={15} /> Attach files or .zip (optional, up to 2 MB)
                <input
                  type="file"
                  multiple
                  className="sr-only"
                  onChange={(e) => {
                    addFiles(Array.from(e.target.files ?? []));
                    e.target.value = "";
                  }}
                />
              </label>
              {files.map((x, i) => (
                <div key={i} className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate">{x.name}</span>
                  <button type="button" title="Remove" onClick={() => setFiles((p) => p.filter((_, j) => j !== i))} className="text-mute hover:text-ink">
                    <X size={13} />
                  </button>
                </div>
              ))}
              <label className="flex cursor-pointer items-center gap-2 text-sm text-mute hover:text-ink">
                <Upload size={15} /> {image ? "Change photo" : "Attach a photo (optional)"}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              </label>
              {image && <img src={image} alt="" className="max-h-40 rounded-lg" />}
              <textarea {...bind("desc")} maxLength={10000} rows={8} placeholder="Notes for yourself: what it is, why you saved it, what to do next" className={field} />
              {error && <div className="text-sm text-red-400">{error}</div>}
              <button className="w-full rounded-lg bg-accent py-2 text-sm font-semibold text-black">{post ? "Save changes" : "Save Project"}</button>
            </form>
          )}
        </div>
      </div>,
      document.body,
    )
  );
}

export function SaveButton({ className = "", onClose }: { className?: string; onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={`absolute top-3 z-20 inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-black hover:brightness-110 ${className}`}
      >
        <Bookmark size={13} /> Save Project
      </button>
      {open && (
        <SaveDialog
          onClose={() => {
            setOpen(false);
            onClose?.();
          }}
        />
      )}
    </>
  );
}
