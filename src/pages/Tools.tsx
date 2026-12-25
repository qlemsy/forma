import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeftRight, Binary, Braces, Clock, Fingerprint, GitCompare, KeySquare, Palette, Play, Regex, RefreshCw, Sparkles, Terminal } from "lucide-react";
import { CopyButton, highlight } from "../lib/markdown";
import { RunOutput } from "../components/RunOutput";
import {
  contrast,
  curlToFetch,
  decodeJwt,
  diffLines,
  escapeHtml,
  formatJson,
  fromBase64,
  hash,
  hideSecrets,
  jsonError,
  jsonToTs,
  matchRegex,
  parseColor,
  parseTime,
  secret,
  toBase64,
  toHsl,
  unescapeHtml,
  uuid,
  type Match,
} from "../lib/tools";

export const TOOLS = [
  { id: "json", label: "JSON", hint: "Format, check, turn into TypeScript types", icon: Braces },
  { id: "diff", label: "Diff", hint: "Compare two versions line by line", icon: GitCompare },
  { id: "regex", label: "Regex", hint: "Test a regular expression", icon: Regex },
  { id: "run", label: "Run JavaScript", hint: "Try a snippet and see the console", icon: Play },
  { id: "curl", label: "cURL to fetch", hint: "Turn a cURL command into JavaScript", icon: Terminal },
  { id: "jwt", label: "JWT", hint: "Read the header and payload of a token", icon: KeySquare },
  { id: "encode", label: "Encode", hint: "Base64, URL and HTML", icon: ArrowLeftRight },
  { id: "hash", label: "Hash", hint: "SHA-1 and SHA-2", icon: Binary },
  { id: "ids", label: "UUID and secrets", hint: "Random IDs, keys and passwords", icon: Fingerprint },
  { id: "time", label: "Timestamp", hint: "Unix time and dates", icon: Clock },
  { id: "color", label: "Color", hint: "HEX, RGB, HSL and contrast", icon: Palette },
] as const;

export type ToolId = (typeof TOOLS)[number]["id"];
type Ask = (prompt: string) => void;

const kept = new Map<string, unknown>();

/** Like useState, but the value survives leaving the section, for example after "Ask AI". */
function useKept<T>(key: string, init: T) {
  const [value, setValue] = useState<T>(() => (kept.has(key) ? (kept.get(key) as T) : init));
  useEffect(() => void kept.set(key, value), [key, value]);
  return [value, setValue] as const;
}

const field = "w-full rounded-xl border border-line bg-panel px-3 py-2 text-sm outline-none focus:border-accent";
const mono = `${field} resize-y font-mono text-[13px] leading-relaxed`;
const button = "inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs transition hover:border-accent disabled:opacity-40";
const primary = "inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-black disabled:opacity-40";
const fence = (lang: string, text: string) => `\`\`\`${lang}\n${text}\n\`\`\``;

function Area({ label, value, onChange, rows = 8, placeholder }: { label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs text-mute">{label}</span>
      <textarea value={value} onChange={(e) => onChange(e.target.value)} rows={rows} placeholder={placeholder} spellCheck={false} className={mono} />
    </label>
  );
}

function Output({ label, value, lang = "" }: { label: string; value: string; lang?: string }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-line bg-[#0b0b0c]">
      <div className="flex items-center justify-between border-b border-line px-3 py-1">
        <span className="text-xs text-mute">{label}</span>
        <CopyButton text={value} />
      </div>
      <pre className="max-h-96 overflow-auto whitespace-pre-wrap break-all p-3 font-mono text-[13px] leading-relaxed text-[#d4d4d8]">
        {lang && value.length < 50_000 ? <code className="hljs" dangerouslySetInnerHTML={{ __html: highlight(value, lang) }} /> : value}
      </pre>
    </div>
  );
}

const Fail = ({ children }: { children: ReactNode }) => (
  <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
    {children}
  </div>
);

const AskAI = ({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) => (
  <button onClick={onClick} disabled={disabled} className={`${button} ml-auto text-accent`}>
    <Sparkles size={13} /> Ask AI
  </button>
);

const attempt = <T,>(fn: () => T): { value?: T; error?: string } => {
  try {
    return { value: fn() };
  } catch (e) {
    return { error: (e as Error).message };
  }
};

function Json({ ask }: { ask: Ask }) {
  const [src, setSrc] = useKept("json", "");
  const [view, setView] = useState<"pretty" | "min" | "types">("pretty");
  const [sort, setSort] = useState(false);
  const result = useMemo(() => {
    if (!src.trim()) return {};
    try {
      return { value: view === "types" ? jsonToTs(src) : formatJson(src, view === "min" ? 0 : 2, sort) };
    } catch (e) {
      return { error: jsonError(src, e) };
    }
  }, [src, view, sort]);
  return (
    <>
      <Area label="JSON" value={src} onChange={setSrc} placeholder='{"name": "Forma", "tags": ["ai"]}' />
      <div className="flex flex-wrap items-center gap-2">
        {(["pretty", "min", "types"] as const).map((v) => (
          <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={`${button} ${view === v ? "border-accent text-accent" : ""}`}>
            {v === "pretty" ? "Format" : v === "min" ? "Minify" : "TypeScript types"}
          </button>
        ))}
        {view !== "types" && (
          <label className="flex items-center gap-1.5 text-xs text-mute">
            <input type="checkbox" checked={sort} onChange={(e) => setSort(e.target.checked)} /> Sort keys
          </label>
        )}
        <AskAI disabled={!src.trim()} onClick={() => ask(`Check this JSON. If it is invalid, fix it and say what was wrong. If it is valid, explain its structure.\n\n${fence("json", src)}`)} />
      </div>
      {result.error && <Fail>{result.error}</Fail>}
      {result.value !== undefined && <Output label={view === "types" ? "TypeScript" : "Result"} value={result.value} lang={view === "types" ? "ts" : "json"} />}
    </>
  );
}

function Diff({ ask }: { ask: Ask }) {
  const [a, setA] = useKept("diffA", "");
  const [b, setB] = useKept("diffB", "");
  const result = useMemo(() => (a || b ? attempt(() => diffLines(a, b)) : {}), [a, b]);
  const added = result.value?.filter((l) => l.type === "+").length ?? 0;
  const removed = result.value?.filter((l) => l.type === "-").length ?? 0;
  const patch = result.value?.map((l) => l.type + l.text).join("\n") ?? "";
  return (
    <>
      <div className="grid gap-3 lg:grid-cols-2">
        <Area label="Before" value={a} onChange={setA} />
        <Area label="After" value={b} onChange={setB} />
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs">
        {result.value && (
          <>
            <span className="text-accent">{added} added</span>
            <span className="text-red-400">{removed} removed</span>
            <CopyButton text={patch} />
          </>
        )}
        <AskAI disabled={!added && !removed} onClick={() => ask(`Review these changes. Point out bugs and risks, then suggest a commit message.\n\n${fence("diff", hideSecrets(patch))}`)} />
      </div>
      {result.error && <Fail>{result.error}</Fail>}
      {result.value && (
        <pre className="max-h-[28rem] overflow-auto rounded-xl border border-line bg-[#0b0b0c] py-2 font-mono text-[13px] leading-relaxed">
          {result.value.map((l, i) => (
            <div key={i} className={`w-max min-w-full px-3 ${l.type === "+" ? "bg-green-500/15 text-green-300" : l.type === "-" ? "bg-red-500/15 text-red-300" : "text-mute"}`}>
              {l.type} {l.text}
            </div>
          ))}
        </pre>
      )}
    </>
  );
}

function RegexTool({ ask }: { ask: Ask }) {
  const [pattern, setPattern] = useKept("pattern", "");
  const [flags, setFlags] = useKept("flags", "g");
  const [text, setText] = useKept("sample", "");
  const [result, setResult] = useState<{ matches: Match[]; error: string }>({ matches: [], error: "" });

  useEffect(() => {
    if (!pattern) return setResult({ matches: [], error: "" });
    return matchRegex(pattern, flags, text, (matches, error) => setResult({ matches, error }));
  }, [pattern, flags, text]);

  const marked: ReactNode[] = [];
  let last = 0;
  result.matches.forEach((m, i) => {
    if (!m.text || m.index < last) return;
    marked.push(text.slice(last, m.index), <mark key={i} className="rounded-sm bg-accent/30 text-ink">{m.text}</mark>);
    last = m.index + m.text.length;
  });
  marked.push(text.slice(last));

  return (
    <>
      <div className="flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="mb-1.5 block text-xs text-mute">Pattern</span>
          <input value={pattern} onChange={(e) => setPattern(e.target.value)} spellCheck={false} placeholder="(\d{4})-(\d{2})" className={`${field} font-mono`} />
        </label>
        <label className="w-24 shrink-0">
          <span className="mb-1.5 block text-xs text-mute">Flags</span>
          <input value={flags} onChange={(e) => setFlags(e.target.value.replace(/[^dgimsuvy]/g, ""))} className={`${field} font-mono`} />
        </label>
      </div>
      <Area label="Test text" value={text} onChange={setText} rows={5} />
      <div className="flex items-center gap-3 text-xs text-mute">
        <span>{result.matches.length} {result.matches.length === 1 ? "match" : "matches"}</span>
        <AskAI disabled={!pattern} onClick={() => ask(`Explain this regular expression step by step and point out cases where it fails.\n\nPattern: /${pattern}/${flags}\n\nTest text:\n${fence("", hideSecrets(text))}`)} />
      </div>
      {result.error && <Fail>{result.error}</Fail>}
      {!!result.matches.length && (
        <>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap break-words rounded-xl border border-line bg-[#0b0b0c] p-3 font-mono text-[13px] leading-relaxed text-mute">{marked}</pre>
          <Output
            label="Matches and groups"
            value={result.matches.map((m, i) => `${i + 1}. at ${m.index}: ${m.text}${m.groups.map((g, j) => `\n   group ${j + 1}: ${g}`).join("")}`).join("\n")}
          />
        </>
      )}
    </>
  );
}

function Run({ ask }: { ask: Ask }) {
  const [code, setCode] = useKept("code", 'const numbers = [1, 2, 3, 4];\nconsole.log(numbers.map((n) => n * n));');
  const [run, setRun] = useState<{ code: string; n: number } | null>(null);
  return (
    <>
      <Area label="JavaScript. Runs in a sandbox, for up to 5 seconds." value={code} onChange={setCode} rows={10} />
      <div className="flex items-center gap-2">
        <button disabled={!code.trim()} onClick={() => setRun((r) => ({ code, n: (r?.n ?? 0) + 1 }))} className={primary}>
          <Play size={13} fill="currentColor" /> Run
        </button>
        <AskAI disabled={!code.trim()} onClick={() => ask(`Find bugs in this code and improve it.\n\n${fence("js", hideSecrets(code))}`)} />
      </div>
      {run && (
        <div className="overflow-hidden rounded-xl border border-line">
          <RunOutput key={run.n} code={run.code} />
        </div>
      )}
    </>
  );
}

function Curl({ ask }: { ask: Ask }) {
  const [src, setSrc] = useKept("curl", "");
  const result = useMemo(() => (src.trim() ? attempt(() => curlToFetch(src)) : {}), [src]);
  return (
    <>
      <Area label="cURL command" value={src} onChange={setSrc} rows={6} placeholder={"curl https://api.example.com/items \\\n  -H 'Content-Type: application/json' \\\n  -d '{\"name\": \"test\"}'"} />
      <div className="flex items-center gap-2">
        <span className="text-xs text-mute">Keys and cookies are hidden before anything goes to the AI.</span>
        <AskAI disabled={!src.trim()} onClick={() => ask(`Turn this request into typed code with error handling and retries. Ask which language if it is not obvious.\n\n${fence("bash", hideSecrets(src))}`)} />
      </div>
      {result.error && <Fail>{result.error}</Fail>}
      {result.value && <Output label="JavaScript" value={result.value} lang="js" />}
    </>
  );
}

function Jwt() {
  const [token, setToken] = useState("");
  const result = useMemo(() => (token.trim() ? attempt(() => decodeJwt(token)) : {}), [token]);
  const names = { iat: "Issued", nbf: "Not valid before", exp: "Expires" };
  return (
    <>
      <Area label="Token" value={token} onChange={setToken} rows={4} placeholder="eyJhbGciOi..." />
      <p className="text-xs text-mute">The token is only decoded here. Its signature is not checked.</p>
      {result.error && <Fail>{result.error}</Fail>}
      {result.value && (
        <>
          {result.value.times.map(([k, t]) => (
            <div key={k} className="text-sm">
              {names[k]}: {new Date(t * 1000).toLocaleString("en-GB")}
              {k === "exp" && <span className={t * 1000 < Date.now() ? "text-red-400" : "text-accent"}> ({t * 1000 < Date.now() ? "expired" : "still valid by date"})</span>}
            </div>
          ))}
          <div className="grid gap-3 lg:grid-cols-2">
            <Output label="Header" value={JSON.stringify(result.value.header, null, 2)} lang="json" />
            <Output label="Payload" value={JSON.stringify(result.value.payload, null, 2)} lang="json" />
          </div>
        </>
      )}
    </>
  );
}

const CODECS = {
  Base64: [toBase64, fromBase64],
  URL: [encodeURIComponent, decodeURIComponent],
  HTML: [escapeHtml, unescapeHtml],
} as const;

function Encode() {
  const [kind, setKind] = useState<keyof typeof CODECS>("Base64");
  const [decode, setDecode] = useState(false);
  const [src, setSrc] = useKept("encode", "");
  const result = useMemo(() => (src ? attempt(() => CODECS[kind][decode ? 1 : 0](src)) : {}), [src, kind, decode]);
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {(Object.keys(CODECS) as (keyof typeof CODECS)[]).map((k) => (
          <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={`${button} ${kind === k ? "border-accent text-accent" : ""}`}>
            {k}
          </button>
        ))}
        <button onClick={() => setDecode((v) => !v)} className={`${button} ml-auto`}>
          <ArrowLeftRight size={13} /> {decode ? "Decoding" : "Encoding"}
        </button>
      </div>
      <Area label="Text" value={src} onChange={setSrc} rows={6} />
      {result.error && <Fail>{result.error}</Fail>}
      {result.value !== undefined && <Output label="Result" value={result.value} />}
    </>
  );
}

const ALGORITHMS = ["SHA-1", "SHA-256", "SHA-384", "SHA-512"] as const;

function Hash() {
  const [src, setSrc] = useState("");
  const [out, setOut] = useState<string[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    Promise.all(ALGORITHMS.map((a) => hash(a, src))).then(
      (v) => live && (setOut(v), setError("")),
      (e: Error) => live && setError(e.message),
    );
    return () => void (live = false);
  }, [src]);
  return (
    <>
      <Area label="Text" value={src} onChange={setSrc} rows={5} />
      {error ? <Fail>{error}</Fail> : src && ALGORITHMS.map((a, i) => <Output key={a} label={a} value={out[i] ?? ""} />)}
    </>
  );
}

const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

function Ids() {
  const [count, setCount] = useState(5);
  const [length, setLength] = useState(32);
  const [symbols, setSymbols] = useState(false);
  const [round, setRound] = useState(0);
  const ids = useMemo(() => Array.from({ length: count }, uuid).join("\n"), [count, round]);
  const keys = useMemo(() => Array.from({ length: 3 }, () => secret(length, LETTERS + (symbols ? "!@#$%^&*-_=+?" : ""))).join("\n"), [length, symbols, round]);
  return (
    <>
      <div className="flex flex-wrap items-center gap-4 text-xs text-mute">
        <label className="flex items-center gap-2">
          UUIDs
          <input type="number" min={1} max={100} value={count} onChange={(e) => setCount(Math.min(100, Math.max(1, Number(e.target.value) || 1)))} className={`${field} w-20`} />
        </label>
        <label className="flex items-center gap-2">
          Secret length
          <input type="number" min={8} max={128} value={length} onChange={(e) => setLength(Math.min(128, Math.max(8, Number(e.target.value) || 8)))} className={`${field} w-20`} />
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={symbols} onChange={(e) => setSymbols(e.target.checked)} /> Symbols
        </label>
        <button onClick={() => setRound((r) => r + 1)} className={`${button} ml-auto text-ink`}>
          <RefreshCw size={13} /> New values
        </button>
      </div>
      <Output label="UUID v4" value={ids} />
      <Output label="Secrets" value={keys} />
    </>
  );
}

function Time() {
  const [input, setInput] = useState(() => String(Math.floor(Date.now() / 1000)));
  const result = useMemo(() => (input.trim() ? attempt(() => parseTime(input)) : {}), [input]);
  const d = result.value;
  return (
    <>
      <div className="flex gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} aria-label="Unix time or date" className={`${field} font-mono`} />
        <button onClick={() => setInput(String(Math.floor(Date.now() / 1000)))} className={`${button} shrink-0`}>
          Now
        </button>
      </div>
      {result.error && <Fail>{result.error}</Fail>}
      {d && (
        <Output
          label="Formats"
          value={`Unix seconds: ${Math.floor(d.getTime() / 1000)}\nUnix milliseconds: ${d.getTime()}\nISO 8601: ${d.toISOString()}\nUTC: ${d.toUTCString()}\nYour time: ${d.toLocaleString("en-GB", { dateStyle: "full", timeStyle: "long" })}`}
        />
      )}
    </>
  );
}

function Color() {
  const [input, setInput] = useKept("color", "#6aa84f");
  const result = useMemo(() => attempt(() => parseColor(input)), [input]);
  const rgb = result.value;
  const hex = rgb ? `#${rgb.map((n) => n.toString(16).padStart(2, "0")).join("")}` : "#000000";
  return (
    <>
      <div className="flex gap-2">
        <input type="color" value={hex} onChange={(e) => setInput(e.target.value)} aria-label="Pick a color" className="h-10 w-14 shrink-0 cursor-pointer rounded-xl border border-line bg-panel p-1" />
        <input value={input} onChange={(e) => setInput(e.target.value)} aria-label="Color value" className={`${field} font-mono`} />
      </div>
      {result.error && <Fail>{result.error}</Fail>}
      {rgb && (
        <>
          <Output label="Formats" value={`${hex}\nrgb(${rgb.join(", ")})\n${toHsl(rgb)}`} />
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["White text", "#ffffff", [255, 255, 255]],
                ["Black text", "#000000", [0, 0, 0]],
              ] as const
            ).map(([label, color, value]) => {
              const ratio = contrast(rgb, [...value]);
              return (
                <div key={label} className="rounded-xl p-4" style={{ background: hex, color }}>
                  <div className="font-semibold">{label}</div>
                  <div className="text-xs">
                    Contrast {ratio.toFixed(2)}:1, {ratio >= 7 ? "passes AAA" : ratio >= 4.5 ? "passes AA" : ratio >= 3 ? "large text only" : "too low"}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

const VIEWS: Record<ToolId, (props: { ask: Ask }) => ReactNode> = {
  json: Json,
  diff: Diff,
  regex: RegexTool,
  run: Run,
  curl: Curl,
  jwt: Jwt,
  encode: Encode,
  hash: Hash,
  ids: Ids,
  time: Time,
  color: Color,
};

export function Tools({ tool, onTool, onAsk }: { tool: ToolId; onTool: (id: ToolId) => void; onAsk: Ask }) {
  const current = TOOLS.find((t) => t.id === tool)!;
  const View = VIEWS[tool];
  return (
    <div className="flex h-full flex-col md:flex-row">
      <aside className="shrink-0 border-b border-line p-3 md:w-60 md:overflow-y-auto md:border-b-0 md:border-r md:p-4">
        <h1 className="mb-1 text-lg font-semibold">Tools</h1>
        <p className="mb-3 hidden text-xs text-mute md:block">Everything here runs in your browser. Nothing is sent anywhere until you send it to the AI yourself.</p>
        <nav className="flex gap-1 overflow-x-auto md:flex-col">
          {TOOLS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              ref={id === tool ? (el) => el?.scrollIntoView({ block: "nearest", inline: "nearest" }) : undefined}
              onClick={() => onTool(id)}
              aria-current={id === tool}
              className={`flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition ${
                id === tool ? "border border-line bg-card text-ink" : "border border-transparent text-mute hover:text-ink"
              }`}
            >
              <Icon size={15} />
              {label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 overflow-y-auto px-4 py-5 md:px-10 md:py-6">
        <div className="mx-auto max-w-4xl">
          <h2 className="text-2xl font-semibold tracking-tight">{current.label}</h2>
          <p className="mb-5 mt-1 text-sm text-mute">{current.hint}</p>
          <div key={tool} className="anim-fade space-y-3">
            <View ask={onAsk} />
          </div>
        </div>
      </main>
    </div>
  );
}
