import { useState, type ReactNode } from "react";
import { smooth } from "../lib/transition";
import { Activity, BarChart3, Check, Clock, Database, KeyRound, NotebookPen, Palette, Search, ShieldCheck, Trash2, UserRound, Wallet } from "lucide-react";
import { PROVIDERS, allModels } from "../lib/models";
import { THEMES } from "../lib/themes";
import { KeyTest } from "../components/KeyTest";
import { Privacy } from "../components/Privacy";
import { About } from "../components/About";
import { LimitField, SessionLine } from "../components/Spend";
import {
  chatsStore,
  customModelsStore,
  dayKey,
  dayLeft,
  limitsStore,
  fmtNum,
  keysStore,
  modelUsageStore,
  money,
  resetSession,
  settingsStore,
  streaks,
  usageStore,
  useStore,
  type DayUsage,
} from "../lib/store";

export type Section = "usage" | "models" | "instructions" | "appearance" | "storage" | "privacy" | "about";

const NAV: { id: Section; label: string; icon: ReactNode; words: string }[] = [
  { id: "usage", label: "Usage", icon: <Activity size={15} />, words: "usage tokens limits activity stats" },
  { id: "models", label: "Models and keys", icon: <KeyRound size={15} />, words: "api models keys providers" },
  { id: "instructions", label: "Instructions", icon: <NotebookPen size={15} />, words: "instructions system prompt rules code style preferences" },
  { id: "appearance", label: "Appearance", icon: <Palette size={15} />, words: "appearance color accent theme" },
  { id: "storage", label: "Storage", icon: <Database size={15} />, words: "storage history clear data" },
  { id: "privacy", label: "Privacy and security", icon: <ShieldCheck size={15} />, words: "privacy security keys data trust tracking cookies source code" },
  { id: "about", label: "About the developer", icon: <UserRound size={15} />, words: "about developer author contacts github telegram email" },
];

const empty: DayUsage = { messages: 0, input: 0, output: 0, cached: 0, cost: 0, saved: 0 };

function Card({ title, icon, children, action }: { title: string; icon: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="mt-8 first:mt-0">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          <span className="text-mute">{icon}</span>
          {title}
        </h2>
        {action}
      </div>
      <div className="rounded-2xl border border-line bg-card p-5">{children}</div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-xs text-mute">{label}</div>
      <div className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">{value}</div>
    </div>
  );
}

function Heatmap({ usage }: { usage: Record<string, DayUsage> }) {
  const weeks = 53;
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((now.getDay() + 6) % 7) - (weeks - 1) * 7);
  const vals = Object.values(usage).map((d) => d.input + d.output);
  const max = Math.max(1, ...vals);
  const today = dayKey(now);
  return (
    <div className="mt-5 overflow-x-auto pb-1">
      <div className="flex gap-[3px]">
        {Array.from({ length: weeks }, (_, w) => (
          <div key={w} className="flex flex-col gap-[3px]">
            {Array.from({ length: 7 }, (_, d) => {
              const date = new Date(monday);
              date.setDate(monday.getDate() + w * 7 + d);
              const key = dayKey(date);
              const future = date > now;
              const t = usage[key] ? usage[key].input + usage[key].output : 0;
              const lvl = t ? Math.min(1, 0.3 + (t / max) * 0.7) : 0;
              return (
                <div
                  key={d}
                  title={`${key}: ${fmtNum(t)} tokens`}
                  className={`h-[10px] w-[10px] rounded-[2px] ${key === today ? "ring-1 ring-accent" : ""}`}
                  style={{
                    opacity: future ? 0 : 1,
                    background: lvl ? `color-mix(in srgb, var(--accent) ${Math.round(lvl * 100)}%, var(--cell))` : "var(--cell)",
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function Bar({ label, left, total, note }: { label: string; left: number; total: number; note?: string }) {
  const pct = total ? Math.max(0, Math.min(100, (left / total) * 100)) : 0;
  return (
    <div className="py-2.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="truncate font-medium">{label}</span>
        <span className="shrink-0 text-mute">
          {`${fmtNum(left)} of ${fmtNum(total)} left`}
          {note ? ` ${note}` : ""}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
        <div className="h-full rounded-full bg-accent transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function LimitsCard() {
  const limits = useStore(limitsStore);
  const mu = useStore(modelUsageStore);
  const keys = useStore(keysStore);
  const custom = useStore(customModelsStore);
  const live = Object.entries(limits).filter(([id]) => keys[id] && PROVIDERS[id]);
  const daily = allModels(custom).filter((m) => m.dayReq && keys[m.provider]);
  const ago = (t: number) => {
    const m = Math.floor((Date.now() - t) / 60000);
    return m < 1 ? "just now" : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago`;
  };
  return (
    <Card title="Limits from the providers" icon={<Clock size={16} />}>
      {!live.length && !daily.length && (
        <div className="text-sm text-mute">
          Add an API key in “Models and keys”. After the first reply, the limits reported by the provider will appear here, plus daily quotas for free models.
        </div>
      )}
      {live.map(([id, l]) => (
        <div key={id} className="mb-2">
          <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-mute">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: PROVIDERS[id].color }} />
            {PROVIDERS[id].name}
            <span className="normal-case">{`· updated ${ago(l.ts)}`}</span>
          </div>
          {l.reqLimit !== undefined && l.reqRemaining !== undefined && (
            <Bar label="Requests in the limit window" left={l.reqRemaining} total={l.reqLimit} />
          )}
          {l.tokLimit !== undefined && l.tokRemaining !== undefined && (
            <Bar label="Tokens in the limit window" left={l.tokRemaining} total={l.tokLimit} />
          )}
        </div>
      ))}
      {daily.length > 0 && (
        <div className={live.length ? "mt-3 border-t border-line pt-3" : ""}>
          <div className="text-xs uppercase tracking-wide text-mute">Daily quotas of free tiers</div>
          {daily.map((m) => (
            <Bar key={m.id} label={m.name} left={dayLeft(m, mu) ?? m.dayReq} total={m.dayReq} note="requests today" />
          ))}
        </div>
      )}
      <p className="mt-3 text-xs text-mute">
        Limits are taken from the provider's responses. If it does not expose them to the browser, the free-tier daily quotas are shown instead: they are counted from requests made in this browser and may differ from the provider's dashboard.
      </p>
    </Card>
  );
}

function UsageSection() {
  const usage = useStore(usageStore);
  const all = Object.entries(usage);
  const lifetime = all.reduce((s, [, d]) => s + d.input + d.output, 0);
  const saved = all.reduce((s, [, d]) => s + d.saved, 0);
  const spent = all.reduce((s, [, d]) => s + d.cost, 0);
  const peak = all.reduce<[string, number]>((b, [k, d]) => (d.input + d.output > b[1] ? [k, d.input + d.output] : b), ["", 0]);
  const { current, longest } = streaks(usage);
  const week = new Date();
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(week);
    d.setDate(week.getDate() - i);
    return usage[dayKey(d)] ?? empty;
  }).reduce(
    (a, d) => ({ messages: a.messages + d.messages, input: a.input + d.input, output: a.output + d.output, cached: a.cached + d.cached }),
    { messages: 0, input: 0, output: 0, cached: 0 },
  );
  const peakLabel = peak[0]
    ? new Date(peak[0] + "T00:00:00").toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" })
    : "—";
  const plural = (n: number) => (n === 1 ? "day" : "days");

  return (
    <>
      <Card title="Spending limit" icon={<Wallet size={16} />}>
        <div className="max-w-xs">
          <LimitField />
          <SessionLine />
        </div>
        <p className="mt-2 text-xs text-mute">
          Once this session's estimated spend reaches the limit, new requests are blocked. A reply that is already running can finish above it, so keep a hard limit in your provider's dashboard too.
        </p>
      </Card>
      <LimitsCard />

      <Card title="Activity" icon={<Activity size={16} />}>
        <div className="grid grid-cols-2 gap-5 md:grid-cols-5">
          <Stat label="Total tokens" value={fmtNum(lifetime)} />
          <Stat label="Saved" value={money(saved)} />
          <Stat label={`Peak: ${peakLabel}`} value={fmtNum(peak[1])} />
          <Stat label="Current streak" value={`${current} ${plural(current)}`} />
          <Stat label="Best streak" value={`${longest} ${plural(longest)}`} />
        </div>
        <Heatmap usage={usage} />
        <div className="mt-3 text-xs text-mute">Total spent: {money(spent)}</div>
      </Card>

      <Card title="Last 7 days" icon={<BarChart3 size={16} />}>
        <div className="grid grid-cols-2 gap-5">
          <Stat label="Messages" value={String(last7.messages)} />
          <Stat label="Tokens" value={fmtNum(last7.input + last7.output)} />
        </div>
        <div className="mt-5 divide-y divide-line border-t border-line text-sm">
          {[
            ["Input tokens", last7.input],
            ["Read from cache", last7.cached],
            ["Output tokens", last7.output],
          ].map(([l, v]) => (
            <div key={l} className="flex justify-between py-3">
              <span className="font-medium">{l}</span>
              <span className="text-mute">{fmtNum(v as number)}</span>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}

const FAL = { id: "fal", name: "fal.ai (3D models)", color: "#ec4899", keyUrl: "https://fal.ai/dashboard/keys", keyHint: "fal key" };

const GITHUB = { id: "github", name: "GitHub (upload projects)", color: "#8b949e", keyUrl: "https://github.com/settings/tokens/new?scopes=repo&description=Forma", keyHint: "ghp_…" };

function ModelsSection() {
  const keys = useStore(keysStore);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  return (
    <div className="space-y-3">
      <p className="text-sm text-mute">Keys are stored only in this browser's localStorage and sent directly to the provider.</p>
      {[...Object.values(PROVIDERS), FAL, GITHUB].map((p) => (
        <div key={p.id} className="rounded-2xl border border-line bg-card p-4">
          <div className="mb-2 flex items-center justify-between">
            <div className="flex items-center gap-2 font-medium">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
              {p.name}
            </div>
            {keys[p.id] ? (
              <span className="flex items-center gap-1 text-xs text-accent">
                <Check size={12} /> saved
              </span>
            ) : (
              <a href={p.keyUrl} target="_blank" rel="noreferrer" className="text-xs text-mute hover:text-accent">
                get a key
              </a>
            )}
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              autoComplete="off"
              placeholder={keys[p.id] ? "••••••••••••" : p.keyHint}
              value={drafts[p.id] ?? ""}
              onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
              className="min-w-0 flex-1 rounded-lg border border-line bg-bg px-3 py-1.5 font-mono text-sm outline-none focus:border-accent"
            />
            <button
              disabled={!drafts[p.id]?.trim()}
              onClick={() => {
                keysStore.set((k) => ({ ...k, [p.id]: drafts[p.id].trim() }));
                setDrafts((d) => ({ ...d, [p.id]: "" }));
              }}
              className="rounded-lg bg-accent px-3.5 text-sm font-semibold text-black disabled:opacity-40"
            >
              Save
            </button>
            {keys[p.id] && (
              <button
                onClick={() =>
                  keysStore.set((k) => {
                    const n = { ...k };
                    delete n[p.id];
                    return n;
                  })
                }
                className="rounded-lg border border-line px-2.5 text-mute hover:border-red-500/60 hover:text-red-400"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
          <KeyTest providerId={p.id} value={drafts[p.id]?.trim() || keys[p.id] || ""} />
        </div>
      ))}
    </div>
  );
}

const ACCENTS = ["#6aa84f", "#4ade80", "#38bdf8", "#a78bfa", "#f472b6", "#fb923c", "#facc15", "#e4e4e7"];

function AppearanceSection() {
  const settings = useStore(settingsStore);
  return (
    <>
      <Card title="Color theme" icon={<Palette size={16} />}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {THEMES.map((th) => {
            const on = settings.theme === th.id;
            return (
              <button
                key={th.id}
                onClick={() => settingsStore.set((s) => ({ ...s, theme: th.id, accent: th.accent }))}
                className={`group rounded-xl border p-2 text-left transition hover:-translate-y-0.5 ${on ? "border-accent" : "border-line hover:border-mute"}`}
              >
                <div className="relative h-14 overflow-hidden rounded-lg border" style={{ background: th.v.bg, borderColor: th.v.line }}>
                  <div className="absolute inset-y-0 left-0 w-3" style={{ background: th.v.panel }} />
                  <div className="absolute left-5 top-2 h-2 w-10 rounded" style={{ background: th.v.ink, opacity: 0.8 }} />
                  <div className="absolute left-5 top-6 h-5 w-14 rounded" style={{ background: th.v.card, border: `1px solid ${th.v.line}` }} />
                  <div className="absolute bottom-2 right-2 h-3 w-3 rounded-full" style={{ background: th.accent }} />
                </div>
                <div className="mt-2 flex items-center justify-between px-0.5 text-xs">
                  <span className={on ? "font-medium text-ink" : "text-mute"}>{th.name}</span>
                  {on && <Check size={12} className="text-accent" />}
                </div>
              </button>
            );
          })}
        </div>
      </Card>
      <Card title="Accent color" icon={<Palette size={16} />}>
        <div className="flex flex-wrap gap-3">
          {ACCENTS.map((c) => (
            <button
              key={c}
              onClick={() => settingsStore.set((s) => ({ ...s, accent: c }))}
              className={`grid h-10 w-10 place-items-center rounded-full transition hover:scale-110 ${
                settings.accent === c ? "ring-2 ring-ink ring-offset-2 ring-offset-card" : ""
              }`}
              style={{ background: c }}
            >
              {settings.accent === c && <Check size={16} className="text-black" />}
            </button>
          ))}
        </div>
      </Card>
    </>
  );
}

function StorageSection() {
  const chats = useStore(chatsStore);
  const [size, setSize] = useState(() => calc());
  function calc() {
    let n = 0;
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith("forma.")) n += (localStorage.getItem(k) ?? "").length;
    } catch {
      /* storage blocked */
    }
    return n;
  }
  const act = (fn: () => void) => {
    fn();
    setSize(calc());
  };
  const Row = ({ label, hint, onClick }: { label: string; hint: string; onClick: () => void }) => (
    <div className="flex items-center justify-between gap-3 py-3">
      <div>
        <div className="text-sm font-medium">{label}</div>
        <div className="text-xs text-mute">{hint}</div>
      </div>
      <button
        onClick={() => confirm(`${label}? This cannot be undone.`) && act(onClick)}
        className="rounded-lg border border-line px-3 py-1.5 text-xs text-mute transition hover:border-red-500/60 hover:text-red-400"
      >
        Clear
      </button>
    </div>
  );
  return (
    <Card title="Data in the browser" icon={<Database size={16} />}>
      <div className="mb-2 text-sm text-mute">
        {`Chats: ${chats.length} · using ≈ ${(size / 1024).toFixed(1)} KB`}
      </div>
      <div className="divide-y divide-line">
        <Row label="Chat history" hint="Conversations are stored only on your device and deleted only by you." onClick={() => chatsStore.set([])} />
        <Row label="Usage statistics" hint="Tokens, streaks and the activity chart." onClick={() => (usageStore.set({}), modelUsageStore.set({}), resetSession())} />
        <Row label="API keys" hint="Removes all saved keys." onClick={() => keysStore.set({})} />
        <Row label="Custom models" hint="Model IDs you added by hand." onClick={() => customModelsStore.set([])} />
      </div>
    </Card>
  );
}

const RULES = ["I use TypeScript with strict mode.", "Answer briefly, code first.", "Use pnpm, not npm.", "Change as little code as possible.", "Comment only what is not obvious."];
const MAX_RULES = 4000;

function InstructionsSection() {
  const { rules } = useStore(settingsStore);
  const set = (value: string) => settingsStore.set((s) => ({ ...s, rules: value.slice(0, MAX_RULES) }));
  return (
    <div className="space-y-3">
      <p className="text-sm text-mute">Added to every message in Chat, Build and Compare, so you do not repeat your stack and habits.</p>
      <textarea
        value={rules}
        onChange={(e) => set(e.target.value)}
        rows={9}
        maxLength={MAX_RULES}
        aria-label="Your instructions"
        placeholder={"My stack is React, TypeScript and Tailwind.\nAsk before adding a dependency."}
        className="w-full resize-y rounded-2xl border border-line bg-card p-4 text-sm leading-relaxed outline-none focus:border-accent"
      />
      <div className="flex flex-wrap gap-2">
        {RULES.filter((r) => !rules.includes(r)).map((r) => (
          <button key={r} onClick={() => set(rules.trim() ? `${rules.trim()}\n${r}` : r)} className="rounded-full border border-line px-3 py-1 text-xs text-mute transition hover:border-accent hover:text-ink">
            {r}
          </button>
        ))}
      </div>
      <div className="flex items-center justify-between text-xs text-mute">
        <span>Saved as you type</span>
        <span className="tabular-nums">
          {rules.length} / {MAX_RULES}
        </span>
      </div>
    </div>
  );
}

export function Settings({ start = "usage" }: { start?: Section }) {
  const [section, setSection] = useState<Section>(start);
  const [q, setQ] = useState("");
  const items = NAV.filter((n) => (n.label + " " + n.words).toLowerCase().includes(q.toLowerCase()));
  const current = NAV.find((n) => n.id === section)!;

  return (
    <div className="flex h-full flex-col md:flex-row">
      <aside className="shrink-0 border-b border-line p-4 md:w-64 md:border-b-0 md:border-r">
        <h1 className="mb-3 text-lg font-semibold">Settings</h1>
        <div className="mb-3 flex items-center gap-2 rounded-lg border border-line bg-panel px-3 py-2">
          <Search size={14} className="text-mute" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search settings"
            className="w-full bg-transparent text-sm outline-none placeholder:text-mute"
          />
        </div>
        <nav className="flex gap-1 overflow-x-auto md:flex-col">
          {items.map((n) => (
            <button
              key={n.id}
              onClick={() => smooth(() => setSection(n.id))}
              className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition ${
                section === n.id ? "border border-line bg-card text-ink" : "border border-transparent text-mute hover:text-ink"
              }`}
            >
              {n.icon}
              {n.label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto px-5 py-6 md:px-10">
        <div key={section} className="page-in mx-auto max-w-3xl">
          <h2 className="mb-6 text-3xl font-semibold tracking-tight">{current.label}</h2>
          {section === "usage" && <UsageSection />}
          {section === "models" && <ModelsSection />}
          {section === "instructions" && <InstructionsSection />}
          {section === "appearance" && <AppearanceSection />}
          {section === "storage" && <StorageSection />}
          {section === "privacy" && <Privacy />}
          {section === "about" && <About />}
        </div>
      </main>
    </div>
  );
}
