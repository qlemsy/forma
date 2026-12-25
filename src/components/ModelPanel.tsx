import { useEffect, useState } from "react";
import { Check, ExternalLink, Eye, EyeOff, KeyRound, ShieldCheck, Trash2, X } from "lucide-react";
import { PROVIDERS, findModel } from "../lib/models";
import { isProxiedProvider } from "../lib/proxy";
import { KeyTest } from "./KeyTest";
import { customModelsStore, dayLeft, fmtNum, keysStore, modelUsageStore, money, useStore } from "../lib/store";

function Cell({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-line bg-card px-3 py-2.5">
      <div className="text-[11px] uppercase tracking-wide text-mute">{label}</div>
      <div className="mt-0.5 text-[15px] font-medium">{value}</div>
      {hint && <div className="mt-0.5 text-[11px] text-mute">{hint}</div>}
    </div>
  );
}

export function ModelPanel({ modelId, onClose }: { modelId: string; onClose: () => void }) {
  const custom = useStore(customModelsStore);
  const keys = useStore(keysStore);
  const usage = useStore(modelUsageStore);
  const model = findModel(modelId, custom);
  const provider = PROVIDERS[model.provider];
  const saved = keys[provider.id] ?? "";
  const [draft, setDraft] = useState(saved);
  const [show, setShow] = useState(false);
  const mu = usage[model.id];
  const known = model.ctx > 0;
  const typical = (2000 / 1e6) * model.priceIn + (1000 / 1e6) * model.priceOut;

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div className="anim-fade fixed inset-0 z-50 grid place-items-center bg-black/60 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="anim-pop max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-line bg-panel p-5 shadow-2xl"
      >
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl text-black" style={{ background: provider.color }}>
              <KeyRound size={18} />
            </span>
            <div>
              <div className="text-lg font-semibold leading-tight">{model.name}</div>
              <div className="text-sm text-mute">
                {provider.name} · <span className="font-mono text-xs">{model.api}</span>
              </div>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-mute transition hover:bg-line hover:text-ink">
            <X size={18} />
          </button>
        </div>

        {isProxiedProvider(provider.id) ? (
          <div className="mt-5 rounded-xl border border-line bg-card p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-medium">{provider.name} (Server proxy)</span>
              <span className="flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-xs text-accent">
                <ShieldCheck size={12} /> key on server
              </span>
            </div>
            <p className="text-xs leading-relaxed text-mute">
              Requests go through <code className="rounded bg-line px-1 font-mono text-[11px] text-ink">/api/chat</code>. Your Gemini API key lives only in server <code className="rounded bg-line px-1 font-mono text-[11px] text-ink">.env</code> (<code className="rounded bg-line px-1 font-mono text-[11px] text-ink">GEMINI_API_KEY</code>) and is never sent to the browser.
            </p>
            <KeyTest providerId={provider.id} value="proxy" />
          </div>
        ) : (
        <div className="mt-5 rounded-xl border border-line bg-card p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <label className="text-sm font-medium">API key {provider.name}</label>
            {saved ? (
              <span className="flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-xs text-accent">
                <Check size={12} /> key saved
              </span>
            ) : (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs text-amber-400">required to work</span>
            )}
          </div>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <input
                type={show ? "text" : "password"}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={provider.keyHint}
                spellCheck={false}
                autoComplete="off"
                className="w-full rounded-lg border border-line bg-bg py-2 pl-3 pr-9 font-mono text-sm outline-none transition focus:border-accent"
              />
              <button
                onClick={() => setShow((v) => !v)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-mute hover:text-ink"
              >
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <button
              disabled={!draft.trim() || draft.trim() === saved}
              onClick={() => keysStore.set((k) => ({ ...k, [provider.id]: draft.trim() }))}
              className="rounded-lg bg-accent px-4 text-sm font-semibold text-black transition enabled:hover:brightness-110 disabled:opacity-40"
            >
              Save
            </button>
            {saved && (
              <button
                onClick={() => {
                  keysStore.set((k) => {
                    const n = { ...k };
                    delete n[provider.id];
                    return n;
                  });
                  setDraft("");
                }}
                className="rounded-lg border border-line px-2.5 text-mute transition hover:border-red-500/60 hover:text-red-400"
                title="Delete key"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
          <KeyTest providerId={provider.id} value={draft.trim() || saved} />
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-mute">
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={13} className="text-accent" /> Stored only in this browser, sent straight to the provider
            </span>
            <a href={provider.keyUrl} target="_blank" rel="noreferrer" className="flex items-center gap-1 text-accent hover:underline">
              Get a key <ExternalLink size={12} />
            </a>
          </div>
        </div>
        )}

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          <Cell label="Context" value={known ? fmtNum(model.ctx) + " " + "tokens" : "—"} />
          <Cell label="Max output" value={model.maxOut ? fmtNum(model.maxOut) + " " + "tokens" : "—"} />
          <Cell label="Input / 1M tokens" value={known ? (model.priceIn ? `$${model.priceIn}` : "free") : "—"} hint={model.free && model.priceIn ? "Free within the free-tier limits" : undefined} />
          <Cell label="Output / 1M tokens" value={known ? (model.priceOut ? `$${model.priceOut}` : "free") : "—"} hint={model.free && model.priceOut ? "Paid price shown" : undefined} />
          <Cell label="Request limits" value={model.rpm} />
          <Cell
            label="Left today"
            value={model.dayReq ? `${dayLeft(model, usage) ?? model.dayReq} of ${fmtNum(model.dayReq)}` : "per plan"}
            hint={model.dayReq ? "Counted from your requests" : "Real limits are shown in Settings → Usage"}
          />
          <Cell
            label="Context cache"
            value={model.cache ? `−${Math.round(model.cache * 100)}% on repeats` : "none"}
            hint={model.cache ? "Saves tokens in long conversations" : undefined}
          />
        </div>

        <div className="mt-4 rounded-xl border border-line bg-card p-3.5">
          <div className="mb-2 text-sm font-medium">Spending and savings</div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
            <span className="text-mute">Typical message (2K → 1K)</span>
            <span className="text-right font-medium">{known ? money(typical) : "—"}</span>
            <span className="text-mute">Your replies</span>
            <span className="text-right font-medium">{mu?.calls ?? 0}</span>
            <span className="text-mute">Tokens used</span>
            <span className="text-right font-medium">{fmtNum((mu?.input ?? 0) + (mu?.output ?? 0))}</span>
            <span className="text-mute">Spent</span>
            <span className="text-right font-medium">{money(mu?.cost ?? 0)}</span>
            <span className="text-mute">Saved by cache</span>
            <span className="text-right font-medium text-accent">{money(mu?.saved ?? 0)}</span>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-mute">
            Prices and limits are approximate: providers change them. Check your provider's dashboard for current values. {provider.note}
          </p>
        </div>

        <button
          onClick={onClose}
          className="mt-4 w-full rounded-xl bg-line py-2.5 text-sm font-medium transition hover:bg-hover"
        >
          Done
        </button>
      </div>
    </div>
  );
}
