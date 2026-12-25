import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Search } from "lucide-react";
import { BUILD_IDS, FREE_IDS, GAME_IDS, PROVIDERS, allModels, customModel, findModel } from "../lib/models";
import { hasProviderAccess, isProxiedProvider } from "../lib/proxy";
import { customModelsStore, keysStore, settingsStore, useStore } from "../lib/store";

const SCOPE_KEY = { chat: "model", build: "buildModel", game: "gameModel" } as const;

export function ModelPill({ onOpenModel, scope = "chat" }: { onOpenModel: (id: string) => void; scope?: keyof typeof SCOPE_KEY }) {
  const builder = scope !== "chat";
  const allowed = [...(scope === "game" ? GAME_IDS : []), ...BUILD_IDS, ...FREE_IDS];
  const settings = useStore(settingsStore);
  const custom = useStore(customModelsStore);
  const keys = useStore(keysStore);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [newId, setNewId] = useState("");
  const [onlyFree, setOnlyFree] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const current = findModel(settings[SCOPE_KEY[scope]], custom);

  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);

  const list = allModels(custom).filter((m) =>
    (!builder || allowed.includes(m.id)) &&
    (!onlyFree || m.free) &&
    (m.name + m.api + PROVIDERS[m.provider].name + m.tags.join(" ") + m.tags.map((x) => x).join(" ")).toLowerCase().includes(q.toLowerCase()),
  );
  const order = Object.keys(PROVIDERS);
  if (scope === "game") order.sort((a, b) => Number(b === "openrouter") - Number(a === "openrouter"));
  const groups = order
    .map((id) => ({ p: PROVIDERS[id], items: list.filter((m) => m.provider === id) }))
    .filter((g) => g.items.length);

  const pick = (id: string) => {
    settingsStore.set((s) => ({ ...s, [SCOPE_KEY[scope]]: id }));
    setOpen(false);
    onOpenModel(id);
  };

  const addCustom = () => {
    const api = newId.trim();
    if (!api) return;
    const m = customModel(current.provider, api);
    customModelsStore.set((p) => (p.some((x) => x.id === m.id) ? p : [...p, m]));
    setNewId("");
    pick(m.id);
  };

  return (
    <div ref={box} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-ink transition hover:bg-line"
      >
        <span className="h-2 w-2 rounded-full" style={{ background: PROVIDERS[current.provider].color }} />
        <span className="max-w-[160px] truncate">{current.name}</span>
        {!hasProviderAccess(current.provider, keys) && <span className="rounded bg-amber-500/15 px-1.5 text-[10px] whitespace-nowrap text-amber-400">key needed</span>}
        <ChevronDown size={14} className={`text-mute transition ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="anim-pop absolute bottom-full left-0 z-30 mb-2 w-[min(340px,calc(100vw-7rem))] overflow-hidden rounded-xl border border-line bg-panel shadow-2xl shadow-black/60">
          <div className="flex items-center gap-2 border-b border-line px-3 py-2">
            <Search size={14} className="text-mute" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search models"
              className="w-full bg-transparent text-sm outline-none placeholder:text-mute"
            />
            <button
              aria-pressed={onlyFree}
              onClick={() => setOnlyFree((v) => !v)}
              className={`shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] transition ${onlyFree ? "border-accent bg-accent/15 text-accent" : "border-line text-mute hover:text-ink"}`}
            >
              Free only
            </button>
          </div>
          <div className="max-h-[340px] overflow-y-auto p-1.5">
            {groups.map(({ p, items }) => (
              <div key={p.id} className="mb-1">
                <div className="flex items-center gap-2 px-2 pb-1 pt-2 text-[11px] uppercase tracking-wide text-mute">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ background: p.color }} />
                  {p.name}
                  {hasProviderAccess(p.id, keys) ? (
                    <span className="inline-flex items-center gap-1 text-[10px] normal-case text-accent">
                      <Check size={11} /> {isProxiedProvider(p.id) ? "proxy" : ""}
                    </span>
                  ) : (
                    items.some((m) => m.free) && (
                      <a href={p.keyUrl} target="_blank" rel="noreferrer" className="ml-auto normal-case text-accent hover:underline">
                        Get free key ↗
                      </a>
                    )
                  )}
                </div>
                {items.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => pick(m.id)}
                    className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm transition hover:bg-line ${
                      m.id === current.id ? "bg-line" : ""
                    }`}
                  >
                    <span className="truncate">{m.name}</span>
                    <span className="ml-2 flex shrink-0 gap-1">
                      {m.free && <span className="rounded bg-accent/15 px-1.5 text-[10px] text-accent">free</span>}
                      {m.tags.slice(0, 1).map((t) => (
                        <span key={t} className="rounded bg-line px-1.5 text-[10px] text-mute">
                          {t}
                        </span>
                      ))}
                    </span>
                  </button>
                ))}
              </div>
            ))}
            {!groups.length && <div className="p-4 text-center text-sm text-mute">Nothing found</div>}
          </div>
          {!builder && (
            <div className="flex items-center gap-2 border-t border-line p-2">
              <input
                value={newId}
                onChange={(e) => setNewId(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addCustom()}
                placeholder={`Custom ID for ${PROVIDERS[current.provider].name}`}
                className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-2.5 py-1.5 font-mono text-xs outline-none focus:border-accent"
              />
              <button onClick={addCustom} className="rounded-lg bg-line p-1.5 text-ink transition hover:bg-accent hover:text-black">
                <Plus size={15} />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
