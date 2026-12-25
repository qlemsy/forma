export type Kind = "openai" | "anthropic" | "gemini";

export interface Provider {
  id: string;
  name: string;
  kind: Kind;
  baseUrl: string;
  keyUrl: string;
  keyHint: string;
  color: string;
  note: string;
}

export interface Model {
  id: string;
  provider: string;
  name: string;
  api: string;
  ctx: number;
  maxOut: number;
  priceIn: number;
  priceOut: number;
  cache: number;
  dayReq: number;
  rpm: string;
  tags: string[];
  free?: boolean;
  custom?: boolean;
}

export const PROVIDERS: Record<string, Provider> = {
  anthropic: {
    id: "anthropic",
    name: "Anthropic",
    kind: "anthropic",
    baseUrl: "https://api.anthropic.com/v1",
    keyUrl: "https://console.anthropic.com/settings/keys",
    keyHint: "sk-ant-…",
    color: "#d97757",
    note: "Paid API, billed per token.",
  },
  openai: {
    id: "openai",
    name: "OpenAI",
    kind: "openai",
    baseUrl: "https://api.openai.com/v1",
    keyUrl: "https://platform.openai.com/api-keys",
    keyHint: "sk-…",
    color: "#10a37f",
    note: "Paid API, needs a funded account.",
  },
  google: {
    id: "google",
    name: "Google Gemini",
    kind: "gemini",
    baseUrl: "/api/chat",
    keyUrl: "https://aistudio.google.com/apikey",
    keyHint: "server .env (GEMINI_API_KEY)",
    color: "#4285f4",
    note: "Routed via server proxy (/api/chat). Key stays in server .env.",
  },
  deepseek: {
    id: "deepseek",
    name: "DeepSeek",
    kind: "openai",
    baseUrl: "https://api.deepseek.com/v1",
    keyUrl: "https://platform.deepseek.com/api_keys",
    keyHint: "sk-…",
    color: "#4d6bfe",
    note: "Cheap API with automatic context caching.",
  },
  groq: {
    id: "groq",
    name: "Groq",
    kind: "openai",
    baseUrl: "https://api.groq.com/openai/v1",
    keyUrl: "https://console.groq.com/keys",
    keyHint: "gsk_…",
    color: "#f55036",
    note: "Very fast inference, free tier available.",
  },
  mistral: {
    id: "mistral",
    name: "Mistral",
    kind: "openai",
    baseUrl: "https://api.mistral.ai/v1",
    keyUrl: "https://console.mistral.ai/api-keys",
    keyHint: "Mistral key",
    color: "#fa520f",
    note: "European provider with a free tier for experiments.",
  },
  xai: {
    id: "xai",
    name: "xAI",
    kind: "openai",
    baseUrl: "https://api.x.ai/v1",
    keyUrl: "https://console.x.ai",
    keyHint: "xai-…",
    color: "#e5e5e5",
    note: "Paid API.",
  },
  openrouter: {
    id: "openrouter",
    name: "OpenRouter",
    kind: "openai",
    baseUrl: "https://openrouter.ai/api/v1",
    keyUrl: "https://openrouter.ai/keys",
    keyHint: "sk-or-…",
    color: "#8b5cf6",
    note: "One key for hundreds of models, some are free.",
  },
};

// Requests per day counted in this browser. OpenRouter's cap is shared by all free models and grows with credit, so it is left to their server.
const DAY_REQ: Record<string, number> = {
  "groq/openai/gpt-oss-120b": 100,
  "groq/openai/gpt-oss-20b": 100,
  "groq/qwen/qwen3.8-27b": 100,
};

const GOOGLE_FREE = "free: limits in Google AI Studio";
const GROQ_FREE = "free: 10/min, 100/day, 8K tokens/min";
const ROUTER_FREE = "free: 20/min, 50/day (1000 after buying $10 of credit)";
const MISTRAL_FREE = "free mode: limits in the Mistral admin panel";
// The list price of Gemini 3.8 Flash doubles on 1 January 2027.
const flash = Date.now() >= Date.UTC(2027, 0, 1) ? 2 : 1;

const free = (provider: string, api: string, name: string, ctx: number, maxOut: number, tags: string[]) =>
  m(provider, api, name, ctx, maxOut, 0, 0, 0, ROUTER_FREE, tags, true);

const m = (
  provider: string,
  api: string,
  name: string,
  ctx: number,
  maxOut: number,
  priceIn: number,
  priceOut: number,
  cache: number,
  rpm: string,
  tags: string[],
  free = false,
): Model => ({
  id: `${provider}/${api}`,
  provider,
  api,
  name,
  ctx,
  maxOut,
  priceIn,
  priceOut,
  cache,
  dayReq: DAY_REQ[`${provider}/${api}`] ?? 0,
  rpm,
  tags,
  free,
});

export const MODELS: Model[] = [
  m("anthropic", "claude-fable-5-2", "Claude Fable 5.2", 1_000_000, 128_000, 8, 40, 0.9, "per account plan", ["top"]),
  m("anthropic", "claude-opus-5-6", "Claude Opus 5.6", 1_000_000, 128_000, 4, 20, 0.9, "per account plan", ["top", "code"]),
  m("anthropic", "claude-sonnet-5-6", "Claude Sonnet 5.6", 1_000_000, 128_000, 2, 10, 0.9, "per account plan", ["balanced", "code"]),
  m("anthropic", "claude-haiku-5-5", "Claude Haiku 5.5", 1_000_000, 128_000, 0.1, 0.5, 0.9, "per account plan", ["fast"]),
  m("openai", "gpt-6.3-astra", "GPT-6.3 Astra", 1_050_000, 128_000, 8, 40, 0.9, "per account plan", ["top", "reasoning"]),
  m("openai", "gpt-6.2-sol", "GPT-6.2 Sol", 1_050_000, 128_000, 2, 10, 0.9, "per account plan", ["balanced"]),
  m("openai", "gpt-6.1-terra", "GPT-6.1 Terra", 1_050_000, 128_000, 1, 5, 0.9, "per account plan", ["fast"]),
  m("openai", "gpt-6-luna", "GPT-6 Luna", 1_050_000, 128_000, 0.1, 0.5, 0.9, "per account plan", ["cheap"]),
  m("google", "gemini-4-carbon", "Gemini 4 Carbon", 1_048_576, 65_536, 4, 20, 0.95, "per account plan", ["top", "code"]),
  m("google", "gemini-helium", "Gemini Helium", 1_048_576, 65_536, 1.5, 7.5, 0.75, GOOGLE_FREE, ["new", "code"], true),
  m("google", "gemini-4-hydrogen", "Gemini 4 Hydrogen", 1_048_576, 65_536, 1.5, 7.5, 0.75, GOOGLE_FREE, ["code"], true),
  m("google", "gemini-3.8-flash", "Gemini 3.8 Flash", 1_000_000, 65_000, 0.75 * flash, 3.75 * flash, 0.75, GOOGLE_FREE, ["balanced", "long context"], true),
  m("google", "gemini-3.6-flash", "Gemini 3.6 Flash", 1_000_000, 65_000, 0.75, 3.75, 0.75, GOOGLE_FREE, ["fast"], true),
  m("google", "gemini-3-flash-preview", "Gemini 3 Flash (preview)", 1_000_000, 65_000, 0.5, 3, 0.75, GOOGLE_FREE, ["preview"], true),
  m("google", "gemini-3.5-flash-lite", "Gemini 3.5 Flash-Lite", 1_000_000, 65_000, 0.3, 2.5, 0.75, GOOGLE_FREE, ["cheap"], true),
  m("google", "gemini-3.1-flash-lite", "Gemini 3.1 Flash-Lite", 1_000_000, 65_000, 0.25, 1.5, 0.75, GOOGLE_FREE, ["cheap"], true),
  m("deepseek", "deepseek-flash", "DeepSeek V4.1 Flash", 1_000_000, 384_000, 0.3, 1.2, 0.98, "no hard limit", ["cheap", "code"]),
  m("deepseek", "deepseek-v4-pro", "DeepSeek V4 Pro", 1_000_000, 384_000, 1.32, 3.96, 0.97, "no hard limit", ["top", "reasoning"]),
  m("groq", "openai/gpt-oss-120b", "GPT-OSS 120B", 131_072, 65_536, 0.15, 0.75, 0, GROQ_FREE, ["open", "very fast"], true),
  m("groq", "openai/gpt-oss-20b", "GPT-OSS 20B", 131_072, 65_536, 0.1, 0.5, 0, GROQ_FREE, ["open", "very fast"], true),
  m("groq", "qwen/qwen3.8-27b", "Qwen 3.8 27B", 131_072, 16_384, 0.8, 4, 0, GROQ_FREE, ["new", "code"], true),
  m("mistral", "mistral-large-latest", "Mistral Large", 1_000_000, 0, 0.7, 2.1, 0, MISTRAL_FREE, ["top", "code"], true),
  m("mistral", "mistral-5-flash", "Mistral 5 Flash", 1_000_000, 256_000, 0.21, 0.6, 0, MISTRAL_FREE, ["new", "code"], true),
  m("mistral", "mistral-small-latest", "Mistral Small", 262_144, 0, 0.15, 0.6, 0, MISTRAL_FREE, ["balanced"], true),
  m("mistral", "mistral-5-nano", "Mistral 5 Nano", 1_000_000, 0, 0.105, 0.3, 0, MISTRAL_FREE, ["new", "fast"], true),
  m("mistral", "ministral-8b-latest", "Ministral 8B", 262_144, 0, 0.15, 0.15, 0, MISTRAL_FREE, ["fast"], true),
  m("xai", "grok-4.7", "Grok 4.7", 500_000, 64_000, 2, 6, 0.75, "per account plan", ["top", "reasoning"]),
  m("xai", "grok-4.3", "Grok 4.3", 1_000_000, 64_000, 1.25, 2.5, 0.75, "per account plan", ["long context"]),
  m("openrouter", "anthropic/claude-sonnet-5.6", "Claude Sonnet 5.6 (OpenRouter)", 1_000_000, 128_000, 2, 10, 0, "per account plan", ["code"]),
  m("openrouter", "deepseek/deepseek-chat", "DeepSeek Chat (OpenRouter)", 164_000, 0, 0.26, 1.03, 0, "per account plan", ["cheap"]),
  m("openrouter", "google/gemini-4-carbon", "Gemini 4 Carbon (OpenRouter)", 1_000_000, 65_536, 4, 20, 0, "per account plan", ["big logic"]),
  m("openrouter", "openai/gpt-4o", "GPT-4o (OpenRouter)", 128_000, 16_384, 2.5, 10, 0, "per account plan", ["all-round"]),
  m("openrouter", "openrouter/auto", "OpenRouter Auto", 128_000, 16_000, 1, 4, 0, "per account plan", ["auto-pick"]),
  free("openrouter", "openrouter/free", "Free Models Router", 128_000, 0, ["auto-pick"]),
  free("openrouter", "z-ai/glm-5.3:free", "GLM 5.3 (free)", 1_000_000, 8_000, ["code"]),
  free("openrouter", "particle-ai/particle-1:free", "Particle-1 (free)", 1_000_000, 0, ["new", "code"]),
  free("openrouter", "prime-intellect/intellect-4:free", "INTELLECT-4 (free)", 1_048_576, 131_072, ["new", "agents"]),
  free("openrouter", "recursive/flint-v1.1:free", "Flint 1.1 (free)", 262_144, 235_929, ["new", "code"]),
  free("openrouter", "nvidia/nemotron-3-ultra-550b-a55b:free", "Nemotron 3 Ultra (free)", 1_000_000, 0, ["new", "top"]),
  free("openrouter", "nvidia/nemotron-3.5-super-vl:free", "Nemotron 3.5 Super VL (free)", 1_000_000, 0, ["new", "images"]),
  free("openrouter", "nvidia/nemotron-3.5-lightning:free", "Nemotron 3.5 Lightning (free)", 1_000_000, 0, ["new", "fast"]),
  free("openrouter", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", "Nemotron 3 Nano Omni (free)", 256_000, 0, ["new", "reasoning"]),
  free("openrouter", "google/gemma-4-31b-it:free", "Gemma 4 31B (free)", 262_144, 32_768, ["open"]),
  free("openrouter", "liquid/lfm-3-1.7b:free", "LFM 3 1.7B (free)", 262_000, 0, ["tiny"]),
];

// strongest model of each provider, offered in the Build chat
export const BUILD_IDS = [
  "anthropic/claude-fable-5-2",
  "openai/gpt-6.3-astra",
  "google/gemini-4-carbon",
  "xai/grok-4.7",
  "deepseek/deepseek-v4-pro",
  "mistral/mistral-large-latest",
  "groq/openai/gpt-oss-120b",
];

export const GAME_IDS = [
  "openrouter/anthropic/claude-sonnet-5.6",
  "openrouter/deepseek/deepseek-chat",
  "openrouter/google/gemini-4-carbon",
  "openrouter/openai/gpt-4o",
];

/** Free models offered in the code chat. Tiny ones cannot build a project. */
export const FREE_IDS = MODELS.filter((x) => x.free && !x.tags.includes("tiny")).map((x) => x.id);

export function allModels(custom: Model[]) {
  return [...MODELS, ...custom.filter((c) => !MODELS.some((x) => x.id === c.id))];
}

export function findModel(id: string, custom: Model[]) {
  const list = allModels(custom);
  // A model that left the catalog falls back to a free one.
  return list.find((x) => x.id === id) ?? list.find((x) => x.id === "google/gemini-3.8-flash")!;
}

export function customModel(provider: string, api: string): Model {
  return {
    id: `${provider}/${api}`,
    provider,
    api,
    name: api,
    ctx: 0,
    maxOut: 0,
    priceIn: 0,
    priceOut: 0,
    cache: 0,
    dayReq: 0,
    rpm: "check with the provider",
    tags: ["custom ID"],
    custom: true,
  };
}
