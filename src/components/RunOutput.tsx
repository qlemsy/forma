import { useEffect, useRef, useState } from "react";
import { RotateCcw, Square, X } from "lucide-react";
import { runJs, type Line, type RunState } from "../lib/runner";

const TONE: Record<Line["type"], string> = { log: "text-ink", info: "text-mute", debug: "text-mute", table: "text-ink", warn: "text-amber-400", error: "text-red-400" };
const STATUS: Record<RunState, string> = { running: "Running", done: "Finished", stopped: "Stopped" };
const small = "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute transition hover:bg-line hover:text-ink";

export function RunOutput({ code, onClose }: { code: string; onClose?: () => void }) {
  const [round, setRound] = useState(0);
  const [lines, setLines] = useState<Line[]>([]);
  const [state, setState] = useState<RunState>("running");
  const stop = useRef(() => {});

  useEffect(() => {
    setLines([]);
    setState("running");
    const end = runJs(code, (line) => setLines((p) => [...p, line]), setState);
    stop.current = end;
    return end;
  }, [code, round]);

  return (
    <div className="border-t border-line bg-panel">
      <div className="flex items-center justify-between px-3 py-1">
        <span role="status" className="text-xs text-mute">
          Console: {STATUS[state]}
        </span>
        <div className="flex items-center gap-1">
          {state === "running" ? (
            <button onClick={() => stop.current()} className={small}>
              <Square size={11} fill="currentColor" /> Stop
            </button>
          ) : (
            <button onClick={() => setRound((r) => r + 1)} className={small}>
              <RotateCcw size={12} /> Run again
            </button>
          )}
          {onClose && (
            <button onClick={onClose} title="Close output" className={small}>
              <X size={13} />
            </button>
          )}
        </div>
      </div>
      <pre className="max-h-64 overflow-auto px-3 pb-3 font-mono text-[12.5px] leading-relaxed">
        {lines.map((l, i) => (
          <div key={i} className={`whitespace-pre-wrap break-words ${TONE[l.type]}`}>
            {l.text}
          </div>
        ))}
        {!lines.length && state !== "running" && <div className="text-mute">No output. Use console.log to print values.</div>}
      </pre>
    </div>
  );
}
