export interface SSEHandlers {
  onEvent: (data: Record<string, any>) => void;
  /** Called whenever a non-JSON keep-alive comment (e.g. `: OPENROUTER PROCESSING`) arrives. */
  onComment?: (comment: string) => void;
  /** Called on every raw chunk received so idle-stream watchdogs stay alive. */
  onPulse?: () => void;
}

export async function readSSE(
  res: Response,
  onEventOrHandlers: ((data: Record<string, any>) => void) | SSEHandlers,
) {
  const handlers: SSEHandlers =
    typeof onEventOrHandlers === "function" ? { onEvent: onEventOrHandlers } : onEventOrHandlers;
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  const line = (l: string) => {
    const trimmed = l.trimEnd();
    if (!trimmed) return;
    if (trimmed.startsWith(":")) {
      handlers.onComment?.(trimmed.slice(1).trim());
      return;
    }
    if (!trimmed.startsWith("data:")) return;
    const raw = trimmed.slice(5).trim();
    if (!raw || raw === "[DONE]") return;
    let data: Record<string, any>;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }
    if (data.error) throw new Error(data.error.message ?? JSON.stringify(data.error));
    handlers.onEvent(data);
  };
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      handlers.onPulse?.();
      buf += value;
      const lines = buf.split("\n");
      buf = lines.pop()!;
      lines.forEach(line);
    }
    line(buf);
  } finally {
    reader.releaseLock();
  }
}
