const sortKeys = (v: unknown): unknown => {
  if (Array.isArray(v)) return v.map(sortKeys);
  if (v && typeof v === "object")
    return Object.fromEntries(
      Object.keys(v)
        .sort()
        .map((k) => [k, sortKeys((v as Record<string, unknown>)[k])]),
    );
  return v;
};

export function formatJson(src: string, indent: number, sort: boolean) {
  const value = JSON.parse(src) as unknown;
  return JSON.stringify(sort ? sortKeys(value) : value, null, indent);
}

/** Adds the line and column to the position that engines report in parse errors. */
export function jsonError(src: string, e: unknown) {
  const message = (e as Error).message;
  const at = /position (\d+)/.exec(message);
  if (!at || /line \d+/.test(message)) return message;
  const before = src.slice(0, Number(at[1])).split("\n");
  return `${message} (line ${before.length}, column ${before[before.length - 1].length + 1})`;
}

const pascal = (s: string) => s.replace(/(^|[^A-Za-z0-9]+)([A-Za-z0-9])/g, (_, __, c: string) => c.toUpperCase()).replace(/[^A-Za-z0-9]/g, "") || "Item";
const singular = (s: string) => (/ies$/i.test(s) ? s.replace(/ies$/i, "y") : /[^s]s$/i.test(s) ? s.slice(0, -1) : `${s}Item`);

export function jsonToTs(src: string) {
  const root = JSON.parse(src) as unknown;
  const out: string[] = [];
  const seen = new Map<string, string>();
  const names = new Set<string>();

  const unique = (base: string) => {
    let name = pascal(base);
    if (/^\d/.test(name)) name = `T${name}`;
    for (let n = 2; names.has(name); n++) name = `${pascal(base)}${n}`;
    names.add(name);
    return name;
  };

  /** Objects from one array are merged, so a key missing in some of them becomes optional. */
  const object = (items: Record<string, unknown>[], hint: string): string => {
    const keys = [...new Set(items.flatMap((o) => Object.keys(o)))];
    const fields = keys.map((k) => {
      const present = items.filter((o) => k in o);
      const type = union(
        present.map((o) => o[k]),
        k,
      );
      const key = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
      return `  ${key}${present.length < items.length ? "?" : ""}: ${type};`;
    });
    const body = `{\n${fields.join("\n")}\n}`;
    const known = seen.get(body);
    if (known) return known;
    const name = unique(hint);
    seen.set(body, name);
    out.push(`interface ${name} ${body}`);
    return name;
  };

  const union = (values: unknown[], hint: string): string => {
    const types = new Set<string>();
    const objects: Record<string, unknown>[] = [];
    const arrays: unknown[][] = [];
    for (const v of values) {
      if (v === null) types.add("null");
      else if (Array.isArray(v)) arrays.push(v);
      else if (typeof v === "object") objects.push(v as Record<string, unknown>);
      else types.add(typeof v);
    }
    if (objects.length) types.add(object(objects, hint));
    if (arrays.length) {
      const items = arrays.flat();
      const inner = items.length ? union(items, singular(hint)) : "unknown";
      types.add(inner.includes("|") ? `(${inner})[]` : `${inner}[]`);
    }
    return [...types].sort((a, b) => Number(a === "null") - Number(b === "null")).join(" | ");
  };

  const top = union([root], "Root");
  if (!names.has("Root")) out.push(`type Root = ${top};`);
  return out.reverse().join("\n\n");
}

export type DiffLine = { type: " " | "+" | "-"; text: string };

export function diffLines(before: string, after: string): DiffLine[] {
  const a = before.split("\n");
  const b = after.split("\n");
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (end < a.length - start && end < b.length - start && a[a.length - 1 - end] === b[b.length - 1 - end]) end++;
  const x = a.slice(start, a.length - end);
  const y = b.slice(start, b.length - end);
  if (x.length * y.length > 4_000_000) throw new Error("These texts differ too much to compare here. Compare smaller parts.");

  const width = y.length + 1;
  const table = new Uint32Array((x.length + 1) * width);
  for (let i = x.length - 1; i >= 0; i--)
    for (let j = y.length - 1; j >= 0; j--)
      table[i * width + j] = x[i] === y[j] ? table[(i + 1) * width + j + 1] + 1 : Math.max(table[(i + 1) * width + j], table[i * width + j + 1]);

  const same = (text: string): DiffLine => ({ type: " ", text });
  const out: DiffLine[] = a.slice(0, start).map(same);
  let i = 0;
  let j = 0;
  while (i < x.length || j < y.length) {
    if (i < x.length && j < y.length && x[i] === y[j]) {
      out.push(same(x[i]));
      i++;
      j++;
    } else if (i < x.length && (j === y.length || table[(i + 1) * width + j] >= table[i * width + j + 1])) out.push({ type: "-", text: x[i++] });
    else out.push({ type: "+", text: y[j++] });
  }
  return out.concat(a.slice(a.length - end).map(same));
}

export interface Match {
  index: number;
  text: string;
  groups: string[];
}

const REGEX_WORKER = `onmessage = (e) => {
  const { pattern, flags, text } = e.data;
  try {
    const re = new RegExp(pattern, flags.includes("g") ? flags : flags + "g");
    const out = [];
    let m;
    while (out.length < 500 && (m = re.exec(text))) {
      out.push({ index: m.index, text: m[0], groups: m.slice(1).map((g) => g ?? "") });
      if (m[0] === "") re.lastIndex++;
      if (!flags.includes("g")) break;
    }
    postMessage({ out });
  } catch (err) {
    postMessage({ error: err.message });
  }
};`;

/** Runs in a worker, so a pattern that backtracks for minutes cannot freeze the page. */
export function matchRegex(pattern: string, flags: string, text: string, done: (matches: Match[], error: string) => void) {
  const url = URL.createObjectURL(new Blob([REGEX_WORKER], { type: "text/javascript" }));
  const worker = new Worker(url);
  const stop = () => {
    clearTimeout(timer);
    worker.terminate();
    URL.revokeObjectURL(url);
  };
  const timer = window.setTimeout(() => {
    stop();
    done([], "This pattern takes too long on this text. Simplify it.");
  }, 1500);
  worker.onmessage = (e: MessageEvent<{ out?: Match[]; error?: string }>) => {
    stop();
    done(e.data.out ?? [], e.data.error ?? "");
  };
  worker.postMessage({ pattern, flags, text });
  return stop;
}

const toBytes = (s: string) => new TextEncoder().encode(s);
const fromBytes = (b: Uint8Array) => new TextDecoder("utf-8", { fatal: true }).decode(b);

export function toBase64(s: string) {
  let out = "";
  for (const byte of toBytes(s)) out += String.fromCharCode(byte);
  return btoa(out);
}

export function fromBase64(s: string) {
  const clean = s.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  try {
    return fromBytes(Uint8Array.from(atob(clean), (c) => c.charCodeAt(0)));
  } catch {
    throw new Error("This is not Base64-encoded text");
  }
}

export const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const unescapeHtml = (s: string) => new DOMParser().parseFromString(s.replace(/</g, "&lt;"), "text/html").documentElement.textContent ?? "";

export function decodeJwt(token: string) {
  const parts = token.trim().replace(/^Bearer\s+/i, "").split(".");
  if (parts.length !== 3) throw new Error("A JWT has three parts separated by dots");
  const read = (part: string) => {
    try {
      return JSON.parse(fromBase64(part)) as Record<string, unknown>;
    } catch {
      throw new Error("The token's header or payload is not valid JSON");
    }
  };
  const header = read(parts[0]);
  const payload = read(parts[1]);
  const times = (["iat", "nbf", "exp"] as const).flatMap((k) => (typeof payload[k] === "number" ? [[k, payload[k] as number] as const] : []));
  return { header, payload, times };
}

export async function hash(algorithm: "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512", text: string) {
  if (!crypto.subtle) throw new Error("Hashing works only over HTTPS or on localhost");
  const digest = await crypto.subtle.digest(algorithm, toBytes(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

export function uuid() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export function secret(length: number, alphabet: string) {
  const limit = 256 - (256 % alphabet.length);
  let out = "";
  while (out.length < length)
    for (const byte of crypto.getRandomValues(new Uint8Array(length))) if (byte < limit && out.length < length) out += alphabet[byte % alphabet.length];
  return out;
}

/** Ten digits or fewer are seconds, longer numbers are milliseconds. */
export function parseTime(input: string) {
  const s = input.trim();
  const date = /^-?\d+$/.test(s) ? new Date(Number(s) * (s.replace("-", "").length <= 10 ? 1000 : 1)) : new Date(s);
  if (Number.isNaN(date.getTime())) throw new Error("Enter a Unix time or a date such as 2026-12-24T18:30:00Z");
  return date;
}

export function parseColor(input: string): [number, number, number] {
  const s = input.trim().toLowerCase();
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(s)?.[1];
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
  }
  const nums = s.match(/-?\d+(\.\d+)?/g)?.map(Number);
  if (nums && nums.length >= 3) {
    if (s.startsWith("rgb")) return nums.slice(0, 3).map((n) => Math.min(255, Math.max(0, Math.round(n)))) as [number, number, number];
    if (s.startsWith("hsl")) {
      const [h, sat, l] = [((nums[0] % 360) + 360) % 360, Math.min(100, nums[1]) / 100, Math.min(100, nums[2]) / 100];
      const f = (n: number) => {
        const k = (n + h / 30) % 12;
        return Math.round(255 * (l - sat * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
      };
      return [f(0), f(8), f(4)];
    }
  }
  throw new Error("Enter a color as #6aa84f, rgb(106, 168, 79) or hsl(102, 36%, 48%)");
}

export function toHsl([r, g, b]: [number, number, number]) {
  const [x, y, z] = [r / 255, g / 255, b / 255];
  const max = Math.max(x, y, z);
  const min = Math.min(x, y, z);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : max === x ? ((y - z) / d + 6) % 6 : max === y ? (z - x) / d + 2 : (x - y) / d + 4;
  return `hsl(${Math.round(h * 60) % 360}, ${Math.round(s * 100)}%, ${Math.round(l * 100)}%)`;
}

export function contrast(a: [number, number, number], b: [number, number, number]) {
  const lum = (c: [number, number, number]) => {
    const [r, g, bl] = c.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Splits a shell command the way bash would for the quoting that "Copy as cURL" produces. */
function words(command: string) {
  const src = command.replace(/\\\r?\n/g, " ").replace(/\^\r?\n/g, " ");
  const out: string[] = [];
  let word = "";
  let quote = "";
  let open = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quote) {
      if (c === quote) quote = "";
      else if (c === "\\" && quote !== "'" && i + 1 < src.length) {
        const next = src[++i];
        word += quote === "$'" ? ({ n: "\n", t: "\t", r: "\r" }[next] ?? next) : '"\\$`'.includes(next) ? next : `\\${next}`;
      } else if (quote === "$'" && c === "'") quote = "";
      else word += c;
    } else if (c === "$" && src[i + 1] === "'") {
      quote = "$'";
      open = true;
      i++;
    } else if (c === "'" || c === '"') {
      quote = c;
      open = true;
    } else if (c === "\\" && i + 1 < src.length) {
      word += src[++i];
      open = true;
    } else if (/\s/.test(c)) {
      if (open) out.push(word);
      word = "";
      open = false;
    } else {
      word += c;
      open = true;
    }
  }
  if (quote) throw new Error("A quote is not closed");
  if (open) out.push(word);
  return out;
}

export function curlToFetch(command: string) {
  const args = words(command.trim());
  if (args[0] !== "curl") throw new Error("The command must start with curl");
  let url = "";
  let method = "";
  let get = false;
  const headers: Record<string, string> = {};
  const data: string[] = [];
  const form: [string, string][] = [];
  const skipped: string[] = [];
  const quiet = new Set(["--compressed", "-s", "--silent", "-L", "--location", "-v", "--verbose", "-i", "--include", "-S", "--show-error", "-f", "--fail"]);

  for (let i = 1; i < args.length; i++) {
    let arg = args[i];
    const cluster = /^-([sSLvifkGI]+)([XHdubAeFomwx][\s\S]*)?$/.exec(arg);
    if (cluster && arg.length > 2) {
      args.splice(i--, 1, ...[...cluster[1]].map((c) => `-${c}`), ...(cluster[2] ? [`-${cluster[2]}`] : []));
      continue;
    }
    let inline: string | undefined;
    const long = /^(--[\w-]+)=([\s\S]*)$/.exec(arg);
    const short = /^-([XHdubAeF])([\s\S]+)$/.exec(arg);
    if (long) [, arg, inline] = long;
    else if (short) [arg, inline] = [`-${short[1]}`, short[2]];
    const value = () => {
      const v = inline ?? args[++i];
      if (v === undefined) throw new Error(`${arg} needs a value`);
      return v;
    };

    if (arg === "-X" || arg === "--request") method = value().toUpperCase();
    else if (arg === "-H" || arg === "--header") {
      const h = value();
      const at = h.indexOf(":");
      if (at > 0) headers[h.slice(0, at).trim()] = h.slice(at + 1).trim();
    } else if (["-d", "--data", "--data-raw", "--data-binary", "--data-ascii"].includes(arg)) data.push(value());
    else if (arg === "--data-urlencode") {
      const v = value();
      const at = v.indexOf("=");
      data.push(at > -1 ? `${v.slice(0, at)}=${encodeURIComponent(v.slice(at + 1))}` : encodeURIComponent(v));
    } else if (arg === "--json") {
      data.push(value());
      headers["Content-Type"] ??= "application/json";
      headers["Accept"] ??= "application/json";
    } else if (arg === "-F" || arg === "--form") {
      const v = value();
      const at = v.indexOf("=");
      form.push([v.slice(0, at), v.slice(at + 1)]);
    } else if (arg === "-u" || arg === "--user") headers["Authorization"] = `Basic ${toBase64(value())}`;
    else if (arg === "-b" || arg === "--cookie") headers["Cookie"] = value();
    else if (arg === "-A" || arg === "--user-agent") headers["User-Agent"] = value();
    else if (arg === "-e" || arg === "--referer") headers["Referer"] = value();
    else if (arg === "-I" || arg === "--head") method = "HEAD";
    else if (arg === "-G" || arg === "--get") get = true;
    else if (arg === "--url") url = value();
    else if (["-o", "--output", "-m", "--max-time", "--connect-timeout", "--retry", "-w", "--write-out", "-c", "--cookie-jar", "-D", "--dump-header"].includes(arg)) value();
    else if (["-x", "--proxy", "--cacert", "--cert", "--key", "-T", "--upload-file"].includes(arg)) {
      skipped.push(arg);
      value();
    }
    else if (quiet.has(arg)) continue;
    else if (arg.startsWith("-")) skipped.push(arg);
    else url = arg;
  }
  if (!url) throw new Error("No address found in the command");
  if (get && data.length) url += (url.includes("?") ? "&" : "?") + data.splice(0).join("&");
  if (!method) method = data.length || form.length ? "POST" : "GET";
  if (data.length && !Object.keys(headers).some((h) => h.toLowerCase() === "content-type")) headers["Content-Type"] = "application/x-www-form-urlencoded";

  const lines: string[] = [];
  if (skipped.length) lines.push(`// Not converted: ${skipped.join(" ")}`);
  if (form.length) {
    lines.push("const form = new FormData();");
    for (const [k, v] of form)
      lines.push(v.startsWith("@") ? `form.append(${JSON.stringify(k)}, file); // ${v.slice(1)}` : `form.append(${JSON.stringify(k)}, ${JSON.stringify(v)});`);
    lines.push("");
  }
  const options: string[] = [];
  if (method !== "GET") options.push(`  method: ${JSON.stringify(method)},`);
  if (Object.keys(headers).length) options.push(`  headers: ${JSON.stringify(headers, null, 2).replace(/\n/g, "\n  ")},`);
  if (form.length) options.push("  body: form,");
  else if (data.length) {
    const body = data.join("&");
    let pretty = "";
    try {
      const parsed = JSON.parse(body) as unknown;
      if (parsed && typeof parsed === "object") pretty = `JSON.stringify(${JSON.stringify(parsed, null, 2).replace(/\n/g, "\n  ")})`;
    } catch {
      /* not JSON */
    }
    options.push(`  body: ${pretty || JSON.stringify(body)},`);
  }
  lines.push(`const response = await fetch(${JSON.stringify(url)}${options.length ? `, {\n${options.join("\n")}\n}` : ""});`);
  lines.push("if (!response.ok) throw new Error(`HTTP ${response.status}`);");
  lines.push(method === "HEAD" ? "console.log([...response.headers]);" : "console.log(await response.text());");
  return lines.join("\n");
}

/** Removes credentials before a request is shown to a model. */
export const hideSecrets = (s: string) =>
  s
    .replace(/((?:authorization|x-api-key|api-key|cookie|x-auth-token)\s*:\s*(?:bearer\s+|basic\s+|key\s+)?)[^'"\r\n]+/gi, "$1<hidden>")
    .replace(/(\s(?:-u|--user|-b|--cookie)\s+)(?:'[^']*'|"[^"]*"|\S+)/g, "$1<hidden>")
    .replace(/\b(sk-[\w-]{16,}|gsk_\w{16,}|ghp_\w{20,}|github_pat_\w{20,}|AIza[\w-]{30,}|xai-\w{20,})\b/g, "<hidden>")
    .replace(/([?&](?:key|token|api_key|apikey|access_token)=)[^&\s'"]+/gi, "$1<hidden>");
