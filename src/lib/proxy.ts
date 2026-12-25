const rawBase = (import.meta.env.VITE_CHAT_API_URL as string | undefined) ?? "";

/** Base URL for the backend SSE proxy (empty = same-origin `/api/chat`). */
export const CHAT_API_URL = `${rawBase.replace(/\/+$/, "")}/api/chat`;

/** Providers whose requests are routed strictly through the server proxy (zero client API keys). */
export const isProxiedProvider = (providerId: string) => providerId === "google";

/** True if the provider is backed by the server proxy or the user entered a client key. */
export const hasProviderAccess = (providerId: string, keys: Record<string, string>) =>
  isProxiedProvider(providerId) || Boolean(keys[providerId]);
