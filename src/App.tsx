import { Fragment, useCallback, useEffect, useState } from "react";
import { CodeXml, Columns3, Download, Gamepad2, LayoutTemplate, MessageSquare, PanelLeft, Plus, Search, Settings as Cog, ScrollText, Trash2, Wrench, Star } from "lucide-react";
import { Chat } from "./components/Chat";
import { NewProject } from "./components/NewProject";
import { Studio } from "./components/Studio";
import { Streak } from "./components/Cat";
import { ModelPanel } from "./components/ModelPanel";
import { Arena } from "./pages/Arena";
import { Templates } from "./pages/Templates";
import { Scripts } from "./pages/Scripts";
import { Games } from "./pages/Games";
import { Community } from "./pages/Community";
import { Tools, TOOLS, type ToolId } from "./pages/Tools";
import { Palette, type Command } from "./components/Palette";
import { SCRIPTS } from "./data/scripts";
import { exportChat } from "./lib/exportChat";
import { Settings, type Section } from "./pages/Settings";
import { chatsStore, settingsStore, useStore } from "./lib/store";
import { smooth } from "./lib/transition";
import { applyTheme } from "./lib/themes";

type Page = "chat" | "build" | "compare" | "tools" | "templates" | "scripts" | "games" | "community" | "settings";

const RAIL: { id: Page; label: string; icon: typeof MessageSquare }[] = [
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "build", label: "Build", icon: CodeXml },
  { id: "compare", label: "Compare models", icon: Columns3 },
  { id: "tools", label: "Tools", icon: Wrench },
  { id: "templates", label: "Templates", icon: LayoutTemplate },
  { id: "scripts", label: "Scripts", icon: ScrollText },
  { id: "games", label: "Games", icon: Gamepad2 },
  { id: "community", label: "Favorites", icon: Star },
  { id: "settings", label: "Settings", icon: Cog },
];

const SETTINGS: [Section, string][] = [
  ["models", "Models and keys"],
  ["instructions", "Instructions"],
  ["appearance", "Appearance"],
  ["storage", "Storage"],
  ["privacy", "Privacy and security"],
  ["about", "About the developer"],
];

const ago = (t: number) => {
  const m = Math.floor((Date.now() - t) / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h} h` : `${Math.floor(h / 24)} d`;
};

export default function App() {
  const settings = useStore(settingsStore);
  const chats = useStore(chatsStore);
  const [page, setPage] = useState<Page>("chat");
  const [chatId, setChatId] = useState<string | null>(null);
  const [buildId, setBuildId] = useState<string | null>(null);
  const [panelModel, setPanelModel] = useState<string | null>(null);
  const [seed, setSeed] = useState<string | null>(null);
  const [side, setSide] = useState(false);
  const [settingsStart, setSettingsStart] = useState<{ section: Section; n: number }>({ section: "usage", n: 0 });
  const [scripts, setScripts] = useState({ query: "", n: 0 });
  const [tool, setTool] = useState<ToolId>("json");
  const [palette, setPalette] = useState(false);

  useEffect(() => {
    document.documentElement.style.setProperty("--accent", settings.accent);
  }, [settings.accent]);

  useEffect(() => {
    applyTheme(settings.theme);
    document.title = "Forma: AI models, templates and scripts";
  }, [settings.theme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.code === "KeyK") {
        e.preventDefault();
        setPalette((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const clearSeed = useCallback(() => setSeed(null), []);

  const edit = (prompt: string) => {
    setChatId(null);
    setSeed(prompt);
    setPage("chat");
  };

  const go = (p: Page) => {
    smooth(() => {
      setPage(p);
      setSide(false);
    });
  };

  const building = page === "build";
  const showPanel = page === "chat" || building;
  const activeId = building ? buildId : chatId;
  const setActiveId = building ? setBuildId : setChatId;
  const history = chats.filter((c) => !!c.project === building);

  const openSettings = (section: Section) => {
    setSettingsStart((v) => ({ section, n: v.n + 1 }));
    go("settings");
  };

  const current = showPanel ? chats.find((c) => c.id === activeId) : undefined;
  const commands: Command[] = !palette
    ? []
    : [
        { id: "new-chat", group: "Action", label: "New chat", icon: Plus, run: () => (setChatId(null), go("chat")) },
        { id: "new-project", group: "Action", label: "New project", icon: Plus, run: () => (setBuildId(null), go("build")) },
        ...(current?.messages.length ? [{ id: "export", group: "Action", label: "Export this chat as Markdown", icon: Download, run: () => exportChat(current) }] : []),
        ...RAIL.map((r) => ({ id: r.id, group: "Go to", label: r.label, icon: r.icon, run: () => go(r.id) })),
        ...TOOLS.map((t) => ({ id: `tool-${t.id}`, group: "Tool", label: t.label, icon: t.icon, run: () => (setTool(t.id), go("tools")) })),
        ...SETTINGS.map(([id, label]) => ({ id: `set-${id}`, group: "Settings", label, icon: Cog, run: () => openSettings(id), deep: true })),
        ...chats.map((c) => ({
          id: `chat-${c.id}`,
          group: c.project ? "Project" : "Chat",
          label: c.title,
          icon: c.project ? CodeXml : MessageSquare,
          run: () => (c.project ? (setBuildId(c.id), go("build")) : (setChatId(c.id), go("chat"))),
          deep: true,
        })),
        ...SCRIPTS.map((s) => ({
          id: `script-${s.id}`,
          group: "Script",
          label: s.title,
          icon: ScrollText,
          run: () => (setScripts((v) => ({ query: s.title, n: v.n + 1 })), go("scripts")),
          deep: true,
        })),
      ];

  return (
    <div className="flex h-dvh flex-col-reverse bg-bg text-ink md:flex-row">
      <nav className="flex shrink-0 items-center justify-around overflow-x-auto border-t border-line bg-panel px-1 pb-[max(0.375rem,env(safe-area-inset-bottom))] pt-1.5 md:w-14 md:flex-col md:justify-start md:gap-2 md:overflow-visible md:border-r md:border-t-0 md:py-3">
        {RAIL.map(({ id, label, icon: Icon }) => (
          <Fragment key={id}>
          {id === "settings" && (
            <button onClick={() => setPalette(true)} title="Search (Ctrl K)" className="hidden h-10 w-10 place-items-center rounded-xl text-mute transition hover:bg-card hover:text-ink md:mt-auto md:grid">
              <Search size={19} />
            </button>
          )}
          <button
            onClick={() => {
              setSettingsStart((v) => ({ ...v, section: "usage" }));
              if (id === "scripts") setScripts((v) => ({ ...v, query: "" }));
              go(id);
            }}
            title={label}
            className={`group relative grid h-10 w-9 place-items-center rounded-xl transition md:w-10 ${
              page === id ? "bg-line text-ink" : "text-mute hover:bg-card hover:text-ink"
            }`}
          >
            <Icon size={19} />
            {page === id && <span className="absolute -left-1.5 hidden h-5 w-[3px] rounded-full bg-accent md:block" />}
            <span className="pointer-events-none absolute left-12 z-40 hidden whitespace-nowrap rounded-md bg-card px-2 py-1 text-xs opacity-0 shadow-lg transition group-hover:opacity-100 md:block">
              {label}
            </span>
          </button>
          </Fragment>
        ))}
      </nav>

      {showPanel && side && (
        <div
          aria-hidden
          onClick={() => setSide(false)}
          className="fixed inset-0 z-20 bg-black/50 backdrop-blur-[1px] md:hidden"
        />
      )}
      {showPanel && (
        <aside
          className={`${side ? "fixed inset-y-0 left-0 z-30 flex shadow-2xl shadow-black/60" : "hidden"} w-64 shrink-0 flex-col border-r border-line bg-panel md:static md:flex md:shadow-none`}
        >
          <div className="space-y-1 p-3">
            <button
              onClick={() => {
                setActiveId(null);
                setSide(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition hover:bg-card"
            >
              <Plus size={16} /> {building ? "New project" : "New chat"}
            </button>
            <button
              onClick={() => {
                setPalette(true);
                setSide(false);
              }}
              className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-mute transition hover:bg-card hover:text-ink"
            >
              <Search size={16} /> Search
              <kbd className="ml-auto hidden rounded border border-line px-1.5 font-mono text-[10px] md:inline">Ctrl K</kbd>
            </button>
          </div>
          <div className="px-4 pb-1 pt-2 text-[11px] uppercase tracking-wide text-mute">History</div>
          <div className="flex-1 space-y-0.5 overflow-y-auto px-2">
            {history.length === 0 && <div className="px-2.5 py-3 text-xs text-mute">Nothing here yet. Chats are saved here automatically.</div>}
            {history.map((c) => (
              <div
                key={c.id}
                onClick={() => {
                  setActiveId(c.id);
                  setSide(false);
                }}
                className={`group flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition ${
                  c.id === activeId ? "bg-card" : "hover:bg-card/60"
                }`}
              >
                <span className="min-w-0 flex-1 truncate">{c.title}</span>
                <span className="text-[11px] text-mute group-hover:hidden">{ago(c.updated)}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    exportChat(c);
                  }}
                  className="text-mute hover:text-ink md:hidden md:group-hover:block"
                  title="Export as Markdown"
                >
                  <Download size={14} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    chatsStore.set((p) => p.filter((x) => x.id !== c.id));
                    if (c.id === activeId) setActiveId(null);
                  }}
                  className="text-mute hover:text-red-400 md:hidden md:group-hover:block"
                  title="Delete chat"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
          <div className="border-t border-line p-3">
            <Streak size={30} />
          </div>
        </aside>
      )}

      <main className="relative min-h-0 min-w-0 flex-1">
        {showPanel && (
          <button
            onClick={() => setSide((v) => !v)}
            aria-label="Toggle history"
            className="absolute left-3 top-3 z-20 rounded-lg bg-panel/80 p-1.5 text-mute backdrop-blur-sm transition hover:bg-line hover:text-ink md:hidden"
          >
            <PanelLeft size={18} />
          </button>
        )}
        <div key={page} className="page-in h-full [view-transition-name:page]">
        {page === "chat" && (
          <Chat
            chatId={chatId}
            setChatId={setChatId}
            onOpenModel={setPanelModel}
            seed={seed}
            onSeedUsed={clearSeed}
            onNavigate={go}
            onPrivacy={() => openSettings("privacy")}
          />
        )}
        {building &&
          (chats.some((c) => c.id === buildId && c.project) ? (
            <Studio key={buildId} chatId={buildId!} onOpenModel={setPanelModel} />
          ) : (
            <NewProject onCreate={setBuildId} />
          ))}
        {page === "compare" && (
          <Arena
            onOpenModel={setPanelModel}
            onOpenChat={(id) => {
              setChatId(id);
              go("chat");
            }}
          />
        )}
        {page === "tools" && <Tools tool={tool} onTool={setTool} onAsk={edit} />}
        {page === "templates" && <Templates onEdit={edit} />}
        {page === "scripts" && <Scripts key={scripts.n} query={scripts.query} onEdit={edit} />}
        {page === "games" && <Games />}
        {page === "community" && <Community />}
        {page === "settings" && <Settings key={settingsStart.n} start={settingsStart.section} />}
        </div>
      </main>

      {palette && <Palette commands={commands} onClose={() => setPalette(false)} />}
      {panelModel && <ModelPanel modelId={panelModel} onClose={() => setPanelModel(null)} />}
    </div>
  );
}
