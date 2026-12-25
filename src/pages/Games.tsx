import { useRef, useState } from "react";
import { ArrowLeft, Download, ExternalLink, Maximize2, Play, RotateCcw } from "lucide-react";
import { GAMES, type Game } from "../data/games";
import { CopyButton } from "../lib/markdown";
import { download, openHtml } from "./Templates";

function Player({ game, onBack }: { game: Game; onBack: () => void }) {
  const [run, setRun] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  return (
    <div className="anim-fade flex h-full flex-col px-4 py-4 md:px-10">
      <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center gap-2">
        <button onClick={onBack} className="rounded-lg p-1.5 text-mute transition hover:bg-line hover:text-ink">
          <ArrowLeft size={18} />
        </button>
        <div className="mr-auto">
          <div className="font-semibold leading-tight">{game.title}</div>
          <div className="text-xs text-mute">{game.controls}</div>
        </div>
        <button
          onClick={() => setRun((r) => r + 1)}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute transition hover:bg-line hover:text-ink"
        >
          <RotateCcw size={13} /> Restart
        </button>
        <button
          onClick={() => frame.current?.requestFullscreen?.()}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute transition hover:bg-line hover:text-ink"
        >
          <Maximize2 size={13} /> Fullscreen
        </button>
        <CopyButton text={game.html} />
        <button
          onClick={() => download(`${game.id}.html`, game.html)}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute transition hover:bg-line hover:text-ink"
        >
          <Download size={13} /> Download
        </button>
        <button
          onClick={() => openHtml(game.html)}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute transition hover:bg-line hover:text-ink"
        >
          <ExternalLink size={13} /> Open tab
        </button>
      </div>
      <iframe
        key={run}
        ref={frame}
        title={game.title}
        srcDoc={game.html}
        sandbox="allow-scripts"
        onLoad={(e) => e.currentTarget.focus()}
        className="anim-pop mx-auto mt-3 w-full max-w-4xl flex-1 rounded-2xl border border-line bg-black"
      />
    </div>
  );
}

export function Games() {
  const [game, setGame] = useState<Game | null>(null);
  if (game) return <Player game={game} onBack={() => setGame(null)} />;
  return (
    <div className="h-full overflow-y-auto px-5 py-6 md:px-10">
      <div className="mx-auto max-w-6xl">
        <h1 className="anim-up text-2xl font-semibold tracking-tight">Games</h1>
        <p className="anim-up mt-1 text-sm text-mute" style={{ animationDelay: "50ms" }}>
          {`${GAMES.length} games, each in a single HTML file. Play here or take the code.`}
        </p>
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {GAMES.map((g, i) => (
            <button
              key={g.id}
              onClick={() => setGame(g)}
              className="anim-up group overflow-hidden rounded-2xl border border-line bg-card text-left transition hover:-translate-y-1 hover:border-accent/60 hover:shadow-2xl hover:shadow-black/40"
              style={{ animationDelay: `${i * 50}ms` }}
            >
              <div className="relative aspect-[16/10] overflow-hidden" style={{ background: g.colors[1] }}>
                <img src={g.cover} alt={`${g.title} gameplay`} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                <span className="absolute bottom-3 right-3 grid h-9 w-9 translate-y-2 place-items-center rounded-full bg-white/90 text-black opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                  <Play size={15} fill="currentColor" />
                </span>
                <span className="absolute left-3 top-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] text-white/85 backdrop-blur">{g.tag}</span>
              </div>
              <div className="p-4">
                <div className="font-medium">{g.title}</div>
                <div className="mt-1 text-sm text-mute">{g.desc}</div>
                <div className="mt-3 text-xs text-mute/70">{g.controls}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
