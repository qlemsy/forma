export async function readSSE(res: Response, onEvent: (data: Record<string, any>) => void) {
  const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  const line = (l: string) => {
    if (!l.startsWith("data:")) return;
    const raw = l.slice(5).trim();
    if (!raw || raw === "[DONE]") return;
    let data: Record<string, any>;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }
    if (data.error) throw new Error(data.error.message ?? JSON.stringify(data.error));
    onEvent(data);
  };
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    const lines = buf.split("\n");
    buf = lines.pop()!;
    lines.forEach(line);
  }
  line(buf);
}
