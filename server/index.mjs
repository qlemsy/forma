import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const DIST_DIR = path.join(ROOT, "dist");

/** Minimal .env loader (no external dependencies). Real process.env values take precedence. */
function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  const content = fs.readFileSync(file, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = val;
  }
}

loadEnv(path.join(ROOT, ".env.local"));
loadEnv(path.join(ROOT, ".env"));

const PORT = Number(process.env.PORT || 8787);
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta";
const RATE_LIMIT_RPM = Math.max(1, Number(process.env.RATE_LIMIT_RPM || 10));
const RATE_WINDOW_MS = 60_000;
const TRUST_PROXY = /^true$/i.test(process.env.TRUST_PROXY || "");
const MAX_BODY_BYTES = 10 * 1024 * 1024; // 10 MB
const UPSTREAM_CONNECT_TIMEOUT_MS = 35_000;

const ALLOWED_ORIGINS = new Set(
  (process.env.ALLOWED_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);

const DEFAULT_MODELS = [
  "gemini-4-carbon",
  "gemini-helium",
  "gemini-4-hydrogen",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-2.5-pro",
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
];

const ALLOWED_MODELS = new Set(
  (process.env.GEMINI_ALLOWED_MODELS ? process.env.GEMINI_ALLOWED_MODELS.split(",") : DEFAULT_MODELS)
    .map((s) => s.trim())
    .filter(Boolean),
);

const MODEL_ID_RE = /^[a-z0-9._-]+$/i;
const SAFE_THINKING_LEVELS = new Set(["minimal", "low", "medium", "high", "xhigh"]);

/** Sliding-window in-memory IP rate limiter. */
const hits = new Map();
setInterval(() => {
  const cutoff = Date.now() - RATE_WINDOW_MS;
  for (const [ip, list] of hits) {
    const fresh = list.filter((t) => t > cutoff);
    if (fresh.length) hits.set(ip, fresh);
    else hits.delete(ip);
  }
}, 60_000).unref();

function getClientIp(req) {
  if (TRUST_PROXY) {
    const fwd = req.headers["x-forwarded-for"];
    if (typeof fwd === "string" && fwd.trim()) return fwd.split(",")[0].trim();
  }
  return req.socket.remoteAddress || "unknown";
}

function checkRateLimit(ip) {
  const now = Date.now();
  const cutoff = now - RATE_WINDOW_MS;
  const list = (hits.get(ip) || []).filter((t) => t > cutoff);
  if (list.length >= RATE_LIMIT_RPM) {
    const retryAfterSec = Math.max(1, Math.ceil((list[0] + RATE_WINDOW_MS - now) / 1000));
    hits.set(ip, list);
    return { allowed: false, remaining: 0, retryAfterSec };
  }
  list.push(now);
  hits.set(ip, list);
  return { allowed: true, remaining: RATE_LIMIT_RPM - list.length, retryAfterSec: 0 };
}

function setSecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (ALLOWED_ORIGINS.has(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Access-Control-Expose-Headers", "Retry-After,X-RateLimit-Limit,X-RateLimit-Remaining");
    return true;
  }
  return false;
}

function sendJson(res, status, data, extraHeaders = {}) {
  if (res.headersSent) return;
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        req.destroy();
        reject(Object.assign(new Error("Payload too large"), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("Invalid JSON body"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function sanitizeThinkingConfig(raw) {
  if (!raw || typeof raw !== "object") return undefined;
  const out = {};
  if (typeof raw.includeThoughts === "boolean") out.includeThoughts = raw.includeThoughts;
  if (typeof raw.thinkingLevel === "string" && SAFE_THINKING_LEVELS.has(raw.thinkingLevel)) {
    out.thinkingLevel = raw.thinkingLevel;
  }
  if (typeof raw.thinkingBudget === "number" && Number.isInteger(raw.thinkingBudget) && raw.thinkingBudget >= -1 && raw.thinkingBudget <= 32768) {
    out.thinkingBudget = raw.thinkingBudget;
  }
  return Object.keys(out).length ? out : undefined;
}

function validateChatPayload(body) {
  if (!body || typeof body !== "object") throw Object.assign(new Error("Invalid request body"), { status: 400 });
  const model = typeof body.model === "string" ? body.model.trim() : "";
  if (!model || !MODEL_ID_RE.test(model) || !ALLOWED_MODELS.has(model)) {
    throw Object.assign(new Error(`Model is not allowed: ${model || "(empty)"}`), { status: 400 });
  }
  if (!Array.isArray(body.contents) || body.contents.length === 0) {
    throw Object.assign(new Error("contents must be a non-empty array"), { status: 400 });
  }
  const contents = body.contents.map((item) => {
    const role = item?.role;
    if (role !== "user" && role !== "model") {
      throw Object.assign(new Error("Invalid message role"), { status: 400 });
    }
    if (!Array.isArray(item?.parts) || item.parts.length === 0) {
      throw Object.assign(new Error("Message parts must be a non-empty array"), { status: 400 });
    }
    return { role, parts: item.parts };
  });

  const payload = { contents };
  if (body.systemInstruction && typeof body.systemInstruction === "object" && Array.isArray(body.systemInstruction.parts)) {
    payload.systemInstruction = { parts: body.systemInstruction.parts };
  }
  const tc = sanitizeThinkingConfig(body.generationConfig?.thinkingConfig);
  if (tc) payload.generationConfig = { thinkingConfig: tc };
  return { model, payload };
}

async function handleChat(req, res) {
  const startedAt = Date.now();
  const ip = getClientIp(req);

  const rl = checkRateLimit(ip);
  res.setHeader("X-RateLimit-Limit", String(RATE_LIMIT_RPM));
  res.setHeader("X-RateLimit-Remaining", String(rl.remaining));
  if (!rl.allowed) {
    console.warn(`[api/chat] rate_limited ip=${ip} retry_after=${rl.retryAfterSec}s`);
    sendJson(
      res,
      429,
      { error: { message: `Rate limit exceeded (${RATE_LIMIT_RPM}/min). Try again in ${rl.retryAfterSec}s.` } },
      { "Retry-After": String(rl.retryAfterSec) },
    );
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.error("[api/chat] GEMINI_API_KEY is missing in server environment");
    sendJson(res, 503, { error: { message: "Server is not configured with GEMINI_API_KEY." } });
    return;
  }

  let validated;
  try {
    const rawBody = await readJsonBody(req);
    validated = validateChatPayload(rawBody);
  } catch (e) {
    sendJson(res, e.status || 400, { error: { message: e.message || "Bad request" } });
    return;
  }

  const { model, payload } = validated;
  const upstreamUrl = `${GEMINI_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`;
  const upstreamAbort = new AbortController();
  let clientClosed = false;

  const onClientClose = () => {
    if (!res.writableEnded) {
      clientClosed = true;
      upstreamAbort.abort();
    }
  };
  req.on("aborted", onClientClose);
  res.on("close", onClientClose);

  const connectTimer = setTimeout(() => {
    upstreamAbort.abort(new Error("Upstream connect timeout"));
  }, UPSTREAM_CONNECT_TIMEOUT_MS);

  let ttftMs = null;
  let reader;
  try {
    const upstreamRes = await fetch(upstreamUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: upstreamAbort.signal,
    });
    clearTimeout(connectTimer);

    if (!upstreamRes.ok) {
      const retryAfter = upstreamRes.headers.get("retry-after");
      const rawErr = await upstreamRes.text();
      console.warn(`[api/chat] model=${model} status=${upstreamRes.status} total=${Date.now() - startedAt}ms ip=${ip}`);
      const headers = {
        "Content-Type": upstreamRes.headers.get("content-type") || "application/json; charset=utf-8",
        "Cache-Control": "no-store",
      };
      if (retryAfter) headers["Retry-After"] = retryAfter;
      res.writeHead(upstreamRes.status, headers);
      res.end(rawErr);
      return;
    }

    if (!upstreamRes.body) {
      sendJson(res, 502, { error: { message: "Upstream returned an empty stream." } });
      return;
    }

    // Disable buffering across Node, Nginx, and reverse proxies so chunks flush immediately.
    res.writeHead(200, {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders?.();

    reader = upstreamRes.body.getReader();
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (clientClosed) break;
      if (ttftMs === null && value?.byteLength) {
        ttftMs = Date.now() - startedAt;
      }
      if (!res.write(value)) {
        await new Promise((resolve) => res.once("drain", resolve));
      }
    }
    res.end();
    console.log(
      `[api/chat] model=${model} status=200 ttft=${ttftMs ?? -1}ms total=${Date.now() - startedAt}ms ip=${ip}${clientClosed ? " (aborted)" : ""}`,
    );
  } catch (e) {
    clearTimeout(connectTimer);
    if (clientClosed) {
      console.log(`[api/chat] model=${model} aborted ttft=${ttftMs ?? -1}ms total=${Date.now() - startedAt}ms ip=${ip}`);
      return;
    }
    const isTimeout = /timeout/i.test(String(e?.message || "")) || e?.name === "TimeoutError";
    const status = isTimeout ? 504 : 502;
    console.error(`[api/chat] model=${model} status=${status} err=${e?.name || "Error"} total=${Date.now() - startedAt}ms ip=${ip}`);
    if (!res.headersSent) {
      sendJson(res, status, { error: { message: isTimeout ? "Gemini did not respond in time." : "Upstream connection failed." } });
    } else {
      res.end();
    }
  } finally {
    clearTimeout(connectTimer);
    req.off("aborted", onClientClose);
    res.off("close", onClientClose);
    try {
      reader?.releaseLock();
    } catch {
      /* already released */
    }
  }
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
};

function serveStatic(req, res, pathname) {
  if (!fs.existsSync(DIST_DIR)) return false;
  const safePath = path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.(\/|\\|$))+/, "");
  let target = path.join(DIST_DIR, safePath === "/" ? "index.html" : safePath);
  if (!target.startsWith(DIST_DIR) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    target = path.join(DIST_DIR, "index.html");
  }
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
  fs.createReadStream(target).pipe(res);
  return true;
}

const server = http.createServer((req, res) => {
  setSecurityHeaders(res);
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const corsOk = applyCors(req, res);

  if (req.method === "OPTIONS") {
    if (!corsOk) {
      res.writeHead(403);
      res.end();
      return;
    }
    res.writeHead(204);
    res.end();
    return;
  }

  if (url.pathname === "/api/health" && req.method === "GET") {
    sendJson(res, 200, {
      ok: true,
      gemini: Boolean(process.env.GEMINI_API_KEY),
      rateLimitRpm: RATE_LIMIT_RPM,
      models: [...ALLOWED_MODELS],
    });
    return;
  }

  if (url.pathname === "/api/chat") {
    if (!corsOk) {
      sendJson(res, 403, { error: { message: "Origin not allowed." } });
      return;
    }
    if (req.method !== "POST") {
      sendJson(res, 405, { error: { message: "Method not allowed. Use POST." } });
      return;
    }
    handleChat(req, res);
    return;
  }

  if (req.method === "GET" && serveStatic(req, res, url.pathname)) return;
  sendJson(res, 404, { error: { message: "Not found" } });
});

server.listen(PORT, () => {
  console.log(
    `[forma-server] listening on http://localhost:${PORT} · gemini=${process.env.GEMINI_API_KEY ? "configured" : "MISSING"} · rate_limit=${RATE_LIMIT_RPM}/min`,
  );
});
