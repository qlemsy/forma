import { useEffect, useState, type KeyboardEvent } from "react";
import { COMMANDS } from "../lib/commands";

/** Command list shown while the input is only "/" and part of a command name. */
export function useSlash(input: string, setInput: (v: string) => void) {
  const typed = /^\/([a-z]*)$/i.exec(input)?.[1]?.toLowerCase();
  const list = typed === undefined ? [] : COMMANDS.filter((c) => c.name.startsWith(typed));
  const [active, setActive] = useState(0);
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    setActive(0);
    setClosed(false);
  }, [input]);

  const open = !closed && list.length > 0;
  const pick = (prompt: string) => setInput(`${prompt}\n\n`);

  /** Returns true when the key was used by the menu. */
  const onKeyDown = (e: KeyboardEvent) => {
    if (!open) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") setActive((a) => (a + (e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length);
    else if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") pick(list[active].prompt);
    else if (e.key === "Escape") setClosed(true);
    else return false;
    e.preventDefault();
    return true;
  };

  const menu = open && (
    <div role="listbox" aria-label="Commands" className="anim-fade absolute bottom-full left-0 z-30 mb-2 max-h-[min(16rem,30vh)] w-full max-w-sm overflow-y-auto rounded-xl border border-line bg-card p-1 shadow-2xl">
      {list.map((c, i) => (
        <button
          key={c.name}
          role="option"
          aria-selected={i === active}
          ref={i === active ? (el) => el?.scrollIntoView({ block: "nearest" }) : undefined}
          onMouseDown={(e) => e.preventDefault()}
          onMouseEnter={() => setActive(i)}
          onClick={() => pick(c.prompt)}
          className={`flex w-full items-baseline gap-3 rounded-lg px-2.5 py-1.5 text-left text-sm ${i === active ? "bg-line" : ""}`}
        >
          <span className="w-20 shrink-0 font-mono text-accent">/{c.name}</span>
          <span className="truncate text-xs text-mute">{c.hint}</span>
        </button>
      ))}
    </div>
  );

  return { menu, onKeyDown };
}
