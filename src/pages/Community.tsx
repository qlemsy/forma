import { ExternalLink, Pencil, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import type { Post } from "../data/published";
import { loadPosts, removePost } from "../lib/posts";
import { CopyButton, highlight } from "../lib/markdown";
import { Review } from "../components/Review";
import { smooth } from "../lib/transition";
import { SaveButton, SaveDialog } from "../components/SaveProject";

export function Community() {
  const [posts, setPosts] = useState(loadPosts);
  const [open, setOpen] = useState<Post | null>(null);
  const [editing, setEditing] = useState<Post | null>(null);
  const load = () => setPosts(loadPosts());

  const remove = (post: Post) => {
    if (!window.confirm(`Delete “${post.title}” from Favorites?`)) return;
    removePost(post.id);
    load();
  };

  return (
    <div className="h-full overflow-y-auto px-5 py-6 md:px-10">
      <div className="mx-auto max-w-5xl">
        <h1 className="anim-up flex items-center gap-2.5 text-2xl font-semibold tracking-tight">
          <Star size={22} className="text-accent" /> Favorites
        </h1>
        <p className="anim-up mt-1 text-sm text-mute" style={{ animationDelay: "50ms" }}>
          Projects you saved, with your own notes. They stay in this browser.
        </p>
        <SaveButton onClose={load} className="!static mt-4" />
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {posts.map((p) => (
            <article
              key={p.id}
              onClick={(e) => {
                if (p.fileCount && !(e.target as HTMLElement).closest("a,button")) smooth(() => setOpen(p));
              }}
              className={`anim-up overflow-hidden rounded-2xl border border-line bg-card p-4 transition duration-300 ${p.fileCount ? "cursor-pointer hover:-translate-y-1 hover:border-accent/60" : ""}`}
            >
              {p.image && <img src={p.image} alt="" className="-mx-4 -mt-4 mb-3 aspect-video w-[calc(100%+2rem)] max-w-none object-cover" />}
              <h2 className="font-medium">{p.title}</h2>
              <div className="text-[11px] text-mute">
                {p.date}
              </div>
              <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap break-words text-sm text-mute">{p.desc}</p>
              {p.code && (
                <pre className="mt-3 max-h-56 overflow-auto rounded-xl border border-line bg-[#0b0b0c] p-3 font-mono text-[12.5px] leading-relaxed">
                  <code className="hljs" dangerouslySetInnerHTML={{ __html: highlight(p.code, p.lang ?? "") }} />
                </pre>
              )}
              <div className="mt-3 flex items-center gap-2">
                {p.code && <CopyButton text={p.code} />}
                {p.github && /^https:\/\/github\.com\//.test(p.github) && (
                  <a href={p.github} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-xs text-mute hover:text-ink">
                    GitHub
                  </a>
                )}
                {!!p.fileCount && (
                  <button onClick={() => smooth(() => setOpen(p))} className="text-xs font-semibold text-accent">
                    Review and download
                  </button>
                )}
                <div className="ml-auto flex items-center gap-1">
                  {p.url && /^https?:\/\//.test(p.url) && (
                    <a href={p.url} target="_blank" rel="noreferrer" className="mr-2 inline-flex items-center gap-1.5 text-xs text-accent">
                      <ExternalLink size={13} /> Open
                    </a>
                  )}
                  <button onClick={() => setEditing(p)} title="Edit" className="rounded-md p-1.5 text-mute hover:bg-line hover:text-ink">
                    <Pencil size={14} />
                  </button>
                  <button onClick={() => remove(p)} title="Delete" className="rounded-md p-1.5 text-mute hover:bg-line hover:text-red-400">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </article>
          ))}
          {posts.length === 0 && (
            <div className="col-span-full rounded-2xl border border-dashed border-line px-6 py-14 text-center">
              <div className="font-medium">Nothing saved yet</div>
              <p className="mx-auto mt-1 max-w-sm text-sm text-mute">Press Save Project to keep a link, files or notes here.</p>
            </div>
          )}
        </div>
      </div>
      {editing && (
        <SaveDialog
          post={editing}
          onClose={() => {
            setEditing(null);
            load();
          }}
        />
      )}
      {open && <Review post={open} onClose={() => smooth(() => setOpen(null))} />}
    </div>
  );
}
