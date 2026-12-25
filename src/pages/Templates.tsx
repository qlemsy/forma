import { createPortal } from "react-dom";
import { useState } from "react";
import { Download, ExternalLink, Monitor, Smartphone, Sparkles, X } from "lucide-react";
import { TEMPLATES, TEMPLATE_CATS, type Site } from "../data/templates";
import { CopyButton } from "../lib/markdown";

export function download(name: string, text: BlobPart, type = "text/html") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function openHtml(html: string) {
  window.open(URL.createObjectURL(new Blob([html], { type: "text/html" })), "_blank");
}

function Detail({ site, onClose, onEdit }: { site: Site; onClose: () => void; onEdit: (s: Site) => void }) {
  const [mobile, setMobile] = useState(false);
  return (
    createPortal(
      <div className="anim-fade text-ink fixed inset-0 z-50 flex flex-col bg-bg/95 backdrop-blur" onMouseDown={onClose}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5" onMouseDown={(e) => e.stopPropagation()}>
          <div>
            <div className="font-semibold">{site.title}</div>
            <div className="text-xs text-mute">{site.desc}</div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex rounded-lg bg-line p-0.5">
              <button onClick={() => setMobile(false)} className={`rounded-md p-1.5 ${!mobile ? "bg-bg" : "text-mute"}`}>
                <Monitor size={15} />
              </button>
              <button onClick={() => setMobile(true)} className={`rounded-md p-1.5 ${mobile ? "bg-bg" : "text-mute"}`}>
                <Smartphone size={15} />
              </button>
            </div>
            <CopyButton text={site.html} />
            <button
              onClick={() => download(`${site.id}.html`, site.html)}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute transition hover:bg-line hover:text-ink"
            >
              <Download size={13} /> Download
            </button>
            <button
              onClick={() => openHtml(site.html)}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute transition hover:bg-line hover:text-ink"
            >
              <ExternalLink size={13} /> Open tab
            </button>
            <button
              onClick={() => onEdit(site)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-black transition hover:brightness-110"
            >
              <Sparkles size={13} /> Refine with AI
            </button>
            <button onClick={onClose} className="rounded-md p-1.5 text-mute transition hover:bg-line hover:text-ink">
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="flex flex-1 justify-center overflow-hidden p-4" onMouseDown={(e) => e.stopPropagation()}>
          <iframe
            title={site.title}
            srcDoc={site.html}
            sandbox="allow-scripts allow-forms"
            className={`anim-pop h-full rounded-xl border border-line bg-white transition-all duration-300 ${mobile ? "w-[390px]" : "w-full max-w-6xl"}`}
          />
        </div>
      </div>,
      document.body,
    )
  );
}

export function Templates({ onEdit }: { onEdit: (prompt: string) => void }) {
  const [cat, setCat] = useState<(typeof TEMPLATE_CATS)[number]>("All");
  const [open, setOpen] = useState<Site | null>(null);
  const list = TEMPLATES.filter((t) => cat === "All" || t.cat === cat);

  const edit = (s: Site) =>
    onEdit(`${`Here is the HTML of the “${s.title}” template. Adapt it to my project and return the full updated HTML in one block.`}\n\nMy project: \n\n\`\`\`html\n${s.html}\n\`\`\``);

  return (
    <div className="h-full overflow-y-auto px-5 py-6 md:px-10">
      <div className="mx-auto max-w-6xl">
        <h1 className="anim-up text-2xl font-semibold tracking-tight">Templates</h1>
        <p className="anim-up mt-1 text-sm text-mute" style={{ animationDelay: "50ms" }}>
          Ready-made sites and pricing blocks. Open them, copy the code or send them to the chat to refine.
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          {TEMPLATE_CATS.map((c) => (
            <button
              key={c}
              onClick={() => setCat(c)}
              className={`rounded-full border px-3.5 py-1 text-sm transition ${
                cat === c ? "border-accent bg-accent/15 text-accent" : "border-line text-mute hover:text-ink"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((t, i) => (
            <button
              key={t.id}
              onClick={() => setOpen(t)}
              className="anim-up group overflow-hidden rounded-2xl border border-line bg-card text-left transition hover:-translate-y-1 hover:border-accent/60"
              style={{ animationDelay: `${i * 40}ms` }}
            >
              <div className="relative aspect-[16/10] overflow-hidden bg-white [container-type:inline-size]">
                <iframe
                  title={t.title}
                  srcDoc={t.html}
                  sandbox="allow-scripts"
                  loading="lazy"
                  tabIndex={-1}
                  className="pointer-events-none absolute left-0 top-0 h-[800px] w-[1280px] origin-top-left border-0"
                  style={{ transform: "scale(tan(atan2(100cqw, 1280px)))" }}
                />
                <div className="absolute inset-0 bg-black/0 transition group-hover:bg-black/20" />
              </div>
              <div className="flex items-center justify-between gap-2 px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate font-medium">{t.title}</div>
                  <div className="truncate text-xs text-mute">{t.desc}</div>
                </div>
                <span className="shrink-0 rounded-full bg-line px-2 py-0.5 text-[11px] text-mute">{t.cat}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
      {open && <Detail site={open} onClose={() => setOpen(null)} onEdit={edit} />}
    </div>
  );
}
