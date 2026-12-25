import { friendlyError } from "./aiService";
import { PROVIDERS } from "./models";
import { CHAT_API_URL } from "./proxy";

export interface KeyCheck {
  ok: boolean;
  message: string;
  models: string[];
}

class Rejected extends Error {}

async function get(name: string, url: string, headers: Record<string, string>) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(20_000) });
  const data = await res.json().catch(() => ({}));
  if (res.ok) return { data, res };
  const detail = data.error?.message ?? data.message ?? data.detail ?? "";
  const text = typeof detail === "string" ? detail : JSON.stringify(detail);
  if (res.status === 400 && /api.?key/i.test(text)) throw new Rejected(`${name} rejected the API key.`);
  throw new Rejected(friendlyError(res.status, name, text));
}

const found = (models: string[], extra = ""): KeyCheck => ({
  ok: true,
  message: `Key works. ${models.length} ${models.length === 1 ? "model" : "models"} available.${extra}`,
  models: [...new Set(models)].sort(),
});

const bearer = (key: string) => ({ authorization: `Bearer ${key}` });
type Listed = { id: string }[];

async function run(id: string, key: string): Promise<KeyCheck> {
  if (id === "github") {
    const { data, res } = await get("GitHub", "https://api.github.com/user", bearer(key));
    const scopes = res.headers.get("x-oauth-scopes")?.split(/,\s*/);
    const message = !scopes || scopes.includes("repo")
      ? `Token works. Signed in as ${data.login}.`
      : scopes.includes("public_repo")
        ? `Token works for public repositories only. Signed in as ${data.login}.`
        : `Signed in as ${data.login}, but the token lacks the "repo" or "public_repo" scope, so uploading will fail.`;
    return { ok: !message.endsWith("will fail."), message, models: [] };
  }
  if (id === "fal") {
    await get("fal.ai", "https://api.fal.ai/v1/models?limit=1", { Authorization: `Key ${key}` });
    return { ok: true, message: "Key accepted. Forma uses the models below. The balance is checked only when you generate.", models: ["fal-ai/flux/schnell", "fal-ai/trellis", "fal-ai/triposr"] };
  }
  const p = PROVIDERS[id];
  if (p.kind === "gemini") {
    const healthUrl = CHAT_API_URL.replace(/\/chat$/, "/health");
    const { data } = await get("Backend proxy", healthUrl, {});
    if (!data.gemini) {
      return { ok: false, message: "Backend proxy is running, but GEMINI_API_KEY is missing in server .env.", models: [] };
    }
    const models = Array.isArray(data.models) ? (data.models as string[]) : [];
    return { ok: true, message: `Proxy connected (/api/chat). ${models.length} Gemini models allowed. Key stays on server.`, models };
  }
  if (p.kind === "anthropic") {
    const { data } = await get(p.name, `${p.baseUrl}/models?limit=1000`, { "x-api-key": key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" });
    return found((data.data as Listed).map((m) => m.id));
  }
  if (id === "openrouter") {
    // The model list is public, so the key itself is checked separately.
    const { data: info } = await get(p.name, `${p.baseUrl}/key`, bearer(key));
    const { data } = await get(p.name, `${p.baseUrl}/models`, bearer(key));
    const left = info.data?.limit_remaining;
    return found((data.data as Listed).map((m) => m.id), typeof left === "number" ? ` Credit left on this key: $${left.toFixed(2)}.` : "");
  }
  const { data } = await get(p.name, `${p.baseUrl}/models`, bearer(key));
  return found((data.data as Listed).map((m) => m.id));
}

export async function testKey(id: string, key: string): Promise<KeyCheck> {
  try {
    return await run(id, key);
  } catch (e) {
    const message =
      e instanceof Rejected ? e.message
      : id === "fal" ? "Could not reach fal.ai from the browser, so the key was not checked. It will be used on the first 3D generation."
      : "Could not reach the provider. Check your connection and try again.";
    return { ok: false, message, models: [] };
  }
}
