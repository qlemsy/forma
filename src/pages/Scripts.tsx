import { useState } from "react";
import { Download, Sparkles } from "lucide-react";
import { SCRIPTS, SCRIPT_CATS } from "../data/scripts";
import { CopyButton, highlight } from "../lib/markdown";
import { download } from "./Templates";

export function Scripts({ onEdit, query = "" }: { onEdit: (prompt: string) => void; query?: string }) {
  const [cat, setCat] = useState<(typeof SCRIPT_CATS)[number]>("All");
  const [q, setQ] = useState(query);
  const list = SCRIPTS.filter(
    (s) => (cat === "All" || s.cat === cat) && (s.title + " " + s.desc).toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <div className="h-full overflow-y-auto px-5 py-6 md:px-10">
      <div className="mx-auto max-w-5xl">
        <h1 className="anim-up text-2xl font-semibold tracking-tight">Scripts</h1>
        <p className="anim-up mt-1 text-sm text-mute" style={{ animationDelay: "50ms" }}>
          Short working snippets: utilities, bots, Roblox and web.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {SCRIPT_CATS.map((c) => (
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
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search"
            className="ml-auto w-full rounded-lg border border-line bg-panel px-3 py-1.5 text-sm outline-none focus:border-accent sm:w-52"
          />
        </div>
        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {list.map((s, i) => (
            <div
              key={s.id}
              className="anim-up overflow-hidden rounded-2xl border border-line bg-card"
              style={{ animationDelay: `${i * 35}ms` }}
            >
              <div className="px-4 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-medium">{s.title}</div>
                  <span className="rounded-full bg-line px-2 py-0.5 text-[11px] text-mute">{s.cat}</span>
                </div>
                <div className="mt-1 text-sm text-mute">{s.desc}</div>
              </div>
              <pre className="mx-4 mt-3 max-h-56 overflow-auto rounded-xl border border-line bg-[#0b0b0c] p-3 font-mono text-[12.5px] leading-relaxed">
                <code className="hljs" dangerouslySetInnerHTML={{ __html: highlight(s.code, s.lang) }} />
              </pre>
              <div className="flex items-center gap-1 px-3 py-2.5">
                <CopyButton text={s.code} />
                <button
                  onClick={() => download(s.file, s.code, "text/plain")}
                  className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute transition hover:bg-line hover:text-ink"
                >
                  <Download size={13} /> {s.file}
                </button>
                <button
                  onClick={() =>
                    onEdit(`Adapt this script to my task and explain the changes.\n\nTask: \n\n\`\`\`${s.lang}\n${s.code}\n\`\`\``)
                  }
                  className="ml-auto inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-accent transition hover:bg-line"
                >
                  <Sparkles size={13} /> With AI
                </button>
              </div>
            </div>
          ))}
          {!list.length && <div className="col-span-full py-16 text-center text-mute">Nothing found</div>}
        </div>
      </div>
    </div>
  );
}
