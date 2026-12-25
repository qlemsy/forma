import { useEffect, useState } from "react";
import { CircleCheck, CircleX, LoaderCircle, Plus } from "lucide-react";
import { testKey, type KeyCheck } from "../lib/keys";
import { allModels, customModel, PROVIDERS } from "../lib/models";
import { isProxiedProvider } from "../lib/proxy";
import { customModelsStore, settingsStore, useStore } from "../lib/store";

export function KeyTest({ providerId, value }: { providerId: string; value: string }) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<KeyCheck | null>(null);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const custom = useStore(customModelsStore);
  const settings = useStore(settingsStore);

  useEffect(() => {
    setResult(null);
    setOpen(false);
  }, [value, providerId]);

  const run = async () => {
    setBusy(true);
    setResult(null);
    setResult(await testKey(providerId, value.trim()));
    setBusy(false);
  };

  const known = allModels(custom).filter((m) => m.provider === providerId);
  const has = (api: string) => !!result?.models.includes(api);
  const missing = result?.ok && result.models.length ? known.filter((m) => !has(m.api)) : [];
  const shown = result?.models.filter((m) => m.toLowerCase().includes(q.toLowerCase())) ?? [];

  const use = (api: string) => {
    const m = known.find((x) => x.api === api) ?? customModel(providerId, api);
    if (!known.some((x) => x.api === api)) customModelsStore.set((p) => [...p, m]);
    settingsStore.set((s) => ({ ...s, model: m.id }));
  };

  return (
    <div className="mt-2">
      <button
        onClick={run}
        disabled={(!isProxiedProvider(providerId) && !value.trim()) || busy}
        className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs transition enabled:hover:border-accent disabled:opacity-40"
      >
        {busy && <LoaderCircle size={13} className="animate-spin" />}
        {busy ? "Testing..." : isProxiedProvider(providerId) ? "Test proxy" : "Test key"}
      </button>
      {result && (
        <div className="anim-fade mt-2 text-xs">
          <div role="status" className={`flex items-start gap-1.5 ${result.ok ? "text-accent" : "text-red-400"}`}>
            {result.ok ? <CircleCheck size={14} className="shrink-0" /> : <CircleX size={14} className="shrink-0" />}
            <span className="break-words">{result.message}</span>
          </div>
          {missing.length > 0 && <div className="mt-1.5 text-amber-400">Not available with this key: {missing.map((m) => m.name).join(", ")}</div>}
          {result.models.length > 0 && (
            <button onClick={() => setOpen((v) => !v)} className="mt-1.5 text-mute underline underline-offset-2 hover:text-ink">
              {open ? "Hide models" : "Show models"}
            </button>
          )}
          {open && (
            <div className="mt-2 rounded-lg border border-line bg-bg p-2">
              {result.models.length > 12 && (
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search models"
                  className="mb-2 w-full rounded-md border border-line bg-panel px-2 py-1 outline-none focus:border-accent"
                />
              )}
              <div className="max-h-48 overflow-y-auto">
                {shown.map((api) => {
                  const active = settings.model === `${providerId}/${api}`;
                  return (
                    <div key={api} className="flex items-center justify-between gap-2 py-0.5">
                      <span className="min-w-0 truncate font-mono">{api}</span>
                      {PROVIDERS[providerId] && (
                        <button
                          onClick={() => use(api)}
                          disabled={active}
                          className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 text-mute hover:bg-line hover:text-ink disabled:text-accent"
                        >
                          {active ? "in use" : (
                            <>
                              <Plus size={11} /> use in chat
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  );
                })}
                {!shown.length && <div className="text-mute">Nothing found</div>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
