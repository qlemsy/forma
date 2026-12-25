import { useState, type ComponentType } from "react";
import { createPortal } from "react-dom";
import { Search } from "lucide-react";

export interface Command {
  id: string;
  group: string;
  label: string;
  icon: ComponentType<{ size?: number }>;
  run: () => void;
  /** Listed only once something is typed. */
  deep?: boolean;
}

export function Palette({ commands, onClose }: { commands: Command[]; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = commands
    .filter((c) => (words.length ? words.every((w) => `${c.group} ${c.label}`.toLowerCase().includes(w)) : !c.deep))
    .slice(0, 50);

  const run = (c?: Command) => {
    if (!c) return;
    onClose();
    c.run();
  };

  return createPortal(
    <div className="anim-fade fixed inset-0 z-[60] flex items-start justify-center bg-bg/80 p-4 pt-[12vh] text-ink backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-label="Search Forma" className="flex max-h-[70vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-line px-4 py-3">
          <Search size={16} className="text-mute" />
          <input
            autoFocus
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                e.preventDefault();
                setActive((a) => (list.length ? (a + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length : 0));
              } else if (e.key === "Enter") {
                e.preventDefault();
                run(list[active]);
              } else if (e.key === "Escape") onClose();
            }}
            placeholder="Search sections, tools, chats and scripts"
            className="w-full bg-transparent text-sm outline-none placeholder:text-mute"
          />
        </div>
        <div role="listbox" className="overflow-y-auto p-1.5">
          {list.map((c, i) => (
            <button
              key={c.id}
              role="option"
              aria-selected={i === active}
              ref={i === active ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined}
              onMouseMove={() => setActive(i)}
              onClick={() => run(c)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm ${i === active ? "bg-line" : ""}`}
            >
              <span className="text-mute">
                <c.icon size={15} />
              </span>
              <span className="min-w-0 flex-1 truncate">{c.label}</span>
              <span className="shrink-0 text-xs text-mute">{c.group}</span>
            </button>
          ))}
          {!list.length && <div className="px-3 py-6 text-center text-sm text-mute">Nothing found</div>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
