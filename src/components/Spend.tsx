import { useEffect, useRef, useState, type ReactNode } from "react";
import { Eraser, Layers, Shrink, Wallet } from "lucide-react";
import { resetSession, sessionStore, settingsStore, useStore } from "../lib/store";
import { count, usd } from "../lib/usage";

function Popover({ label, tone = "", children }: { label: ReactNode; tone?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);
  return (
    <div ref={box} className="sm:relative">
      <button
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`inline-flex items-center gap-1.5 rounded-full border border-line bg-panel px-3 py-1 tabular-nums transition hover:text-ink ${tone}`}
      >
        {label}
      </button>
      {open && (
        <div className="anim-pop fixed inset-x-3 bottom-24 z-40 mx-auto w-auto max-w-xs rounded-xl border border-line bg-panel p-3 text-left text-ink shadow-2xl shadow-black/60 sm:absolute sm:inset-x-auto sm:bottom-full sm:left-1/2 sm:mb-2 sm:w-72 sm:-translate-x-1/2">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export function LimitField() {
  const { limit } = useStore(settingsStore);
  const [draft, setDraft] = useState(limit ? String(limit) : "");
  return (
    <label className="flex items-center justify-between gap-2 text-xs text-mute">
      Session limit, $
      <input
        inputMode="decimal"
        value={draft}
        placeholder="off"
        onChange={(e) => {
          const text = e.target.value.replace(",", ".");
          if (!/^\d*\.?\d*$/.test(text)) return;
          setDraft(text);
          settingsStore.set((s) => ({ ...s, limit: Number(text) || 0 }));
        }}
        className="w-24 rounded-md border border-line bg-bg px-2 py-1 text-right text-ink outline-none focus:border-accent"
      />
    </label>
  );
}

export function SessionLine() {
  const session = useStore(sessionStore);
  return (
    <div className="mt-3 flex items-center justify-between gap-2 text-xs text-mute">
      <span>
        This session: ≈ {usd(session.cost)} · {count(session.tokens)} tokens
      </span>
      <button onClick={resetSession} className="rounded-lg border border-line px-2.5 py-1 transition hover:border-accent hover:text-ink">
        Reset
      </button>
    </div>
  );
}

export function SpendPill() {
  const session = useStore(sessionStore);
  const { limit } = useStore(settingsStore);
  const share = limit ? session.cost / limit : 0;
  return (
    <Popover
      tone={share >= 1 ? "border-red-500/50 text-red-400" : share >= 0.8 ? "border-amber-500/50 text-amber-400" : ""}
      label={
        <>
          <Wallet size={12} /> {usd(session.cost)}
          {limit ? ` / ${usd(limit)}` : ""}
        </>
      }
    >
      {() => (
        <div className="space-y-2">
          <div className="text-sm font-medium">This session</div>
          <div className="text-xs text-mute">
            {count(session.requests)} requests · {count(session.tokens)} tokens · ≈ {usd(session.cost)}
          </div>
          {limit > 0 && (
            <div className="h-1.5 overflow-hidden rounded-full bg-line">
              <div className={`h-full rounded-full ${share >= 1 ? "bg-red-400" : share >= 0.8 ? "bg-amber-400" : "bg-accent"}`} style={{ width: `${Math.min(100, share * 100)}%` }} />
            </div>
          )}
          <LimitField />
          <button onClick={resetSession} className="w-full rounded-lg border border-line py-1.5 text-xs transition hover:border-accent">
            Reset session total
          </button>
          <p className="text-[11px] leading-relaxed text-mute">
            Calculated from list prices, so free tiers may charge nothing. 3D generations on fal.ai are not counted.
            {session.unpriced > 0 && ` ${session.unpriced} requests used a model with an unknown price.`}
          </p>
        </div>
      )}
    </Popover>
  );
}

interface ContextProps {
  tokens: number;
  cost: number | null;
  canTrim: boolean;
  busy: boolean;
  onCompress: () => void;
  onClear: () => void;
}

export function ContextPill({ tokens, cost, canTrim, busy, onCompress, onClear }: ContextProps) {
  const { contextWindow } = useStore(settingsStore);
  return (
    <Popover
      tone={tokens > 30_000 ? "border-amber-500/50 text-amber-400" : ""}
      label={
        <>
          <Layers size={12} /> ~{count(tokens)} tok{contextWindow > 0 ? ` · last ${contextWindow}` : ""}
        </>
      }
    >
      {(close) => (
        <div className="space-y-2">
          <div className="text-sm font-medium">Sent with the next message</div>
          <div className="text-xs text-mute">
            About {count(tokens)} tokens of history{cost === null ? "" : `, ≈ ${usd(cost)} per message before any cache discount`}.
          </div>
          <div className="flex gap-1 rounded-lg border border-line bg-bg/60 p-0.5 text-[11px]">
            {[
              { val: 8, label: "Last 8 (fast)" },
              { val: 0, label: "Full history" },
            ].map((opt) => (
              <button
                key={opt.val}
                type="button"
                aria-pressed={contextWindow === opt.val}
                onClick={() => settingsStore.set((s) => ({ ...s, contextWindow: opt.val }))}
                className={`flex-1 rounded-md px-2 py-1 transition ${
                  contextWindow === opt.val ? "bg-accent/20 text-accent" : "text-mute hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {[
            { icon: <Shrink size={13} />, title: "Compress chat", hint: "Older messages become a summary. The newest files stay; images and PDFs are only described. Uses one request.", run: onCompress },
            { icon: <Eraser size={13} />, title: "Clear old history", hint: "Only the last exchange is sent. Free, and can be undone.", run: onClear },
          ].map((a) => (
            <button
              key={a.title}
              disabled={!canTrim || busy}
              onClick={() => {
                close();
                a.run();
              }}
              className="block w-full rounded-lg border border-line p-2 text-left transition enabled:hover:border-accent disabled:opacity-40"
            >
              <span className="flex items-center gap-1.5 text-xs font-medium">
                {a.icon} {a.title}
              </span>
              <span className="mt-0.5 block text-[11px] text-mute">{a.hint}</span>
            </button>
          ))}
          {!canTrim && <p className="text-[11px] text-mute">Available once there are older messages.</p>}
        </div>
      )}
    </Popover>
  );
}
