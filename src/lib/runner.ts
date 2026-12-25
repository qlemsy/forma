export interface Line {
  type: "log" | "info" | "warn" | "error" | "debug" | "table";
  text: string;
}
export type RunState = "running" | "done" | "stopped";

export const canRun = (lang: string) => /^(js|javascript|mjs)$/i.test(lang);

const TIMEOUT = 5000;
const SETTLE = 1500;

const HARNESS = `
let count = 0;
const fmt = (v) => {
  if (typeof v === "string") return v;
  if (v instanceof Error) return v.name + ": " + v.message;
  if (typeof v === "function") return String(v).slice(0, 200);
  try {
    const s = JSON.stringify(v, (k, x) => (typeof x === "bigint" ? x + "n" : x instanceof Map ? Object.fromEntries(x) : x instanceof Set ? [...x] : x), 2);
    return s === undefined ? String(v) : s;
  } catch {
    return String(v);
  }
};
const send = (type, args) => {
  if (count > 300) return;
  if (++count > 300) return postMessage({ type: "warn", text: "Output stopped after 300 lines" });
  postMessage({ type, text: args.map(fmt).join(" ").slice(0, 4000) });
};
for (const k of ["log", "info", "warn", "error", "debug", "table"]) console[k] = (...args) => send(k, args);
const fail = (e) => {
  send("error", [e]);
  if (e && e.name === "ReferenceError" && /\\b(document|window|alert|localStorage)\\b/.test(e.message)) send("info", ["This script needs a web page. Ask for an HTML file and use Preview."]);
};
self.onerror = (message) => (send("error", [message]), true);
self.onunhandledrejection = (e) => (e.preventDefault(), fail(e.reason));
onmessage = async (e) => {
  try {
    const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor;
    await new AsyncFunction(e.data)();
  } catch (err) {
    fail(err);
  }
  postMessage({ type: "done" });
};`;

const BRIDGE = `<script>
const url = URL.createObjectURL(new Blob([${JSON.stringify(HARNESS)}], { type: "text/javascript" }));
const worker = new Worker(url);
worker.onmessage = (e) => parent.postMessage(e.data, "*");
worker.onerror = (e) => parent.postMessage({ type: "error", text: e.message || "The code could not be run" }, "*");
onmessage = (e) => e.source === parent && worker.postMessage(e.data);
parent.postMessage({ type: "ready" }, "*");
</script>`;

/**
 * Runs JavaScript in a worker inside a sandboxed frame: it cannot read this site's storage,
 * and an endless loop is ended without freezing the page.
 */
export function runJs(code: string, onLine: (line: Line) => void, onState: (state: RunState) => void) {
  const source = code.replace(/^(\s*)export\s+default\s+/gm, "$1").replace(/^(\s*)export\s+(?=(async\s+)?(function|class|const|let|var)\b)/gm, "$1");
  const frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts");
  frame.hidden = true;
  let settle = 0;
  let finished = false;
  let over = false;

  const end = (state: RunState) => {
    if (over) return;
    over = true;
    clearTimeout(limit);
    clearTimeout(settle);
    window.removeEventListener("message", receive);
    frame.remove();
    onState(state);
  };
  const receive = (e: MessageEvent) => {
    if (e.source !== frame.contentWindow) return;
    const data = e.data as { type: Line["type"] | "ready" | "done"; text: string };
    if (data.type === "ready") return frame.contentWindow!.postMessage(source, "*");
    if (data.type === "done") finished = true;
    else onLine({ type: data.type, text: String(data.text) });
    if (finished) {
      clearTimeout(settle);
      settle = window.setTimeout(() => end("done"), SETTLE);
    }
  };

  const limit = window.setTimeout(() => {
    if (!finished) onLine({ type: "error", text: `Stopped after ${TIMEOUT / 1000} seconds. Check for an endless loop.` });
    end(finished ? "done" : "stopped");
  }, TIMEOUT);
  window.addEventListener("message", receive);
  if (/^\s*import\s[\s\S]*?from\s|^\s*import\s+['"]/m.test(code)) {
    onLine({ type: "error", text: "Imports cannot be run here. Run this file in your own project." });
    queueMicrotask(() => end("done"));
  } else {
    frame.srcdoc = BRIDGE;
    document.body.append(frame);
  }
  return () => end("stopped");
}
