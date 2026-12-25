import { fileName } from "./project";
import type { Chat } from "./store";
import { download } from "../pages/Templates";

export function exportChat(chat: Chat) {
  const body = chat.messages.map((m) => {
    const files = m.files?.length ? `\n\n_Attached: ${m.files.map((f) => f.name).join(", ")}_` : "";
    return `## ${m.role === "user" ? "You" : (m.model ?? "Assistant")}\n\n${m.content}${files}`;
  });
  download(`${fileName(chat.title)}.md`, [`# ${chat.title}`, ...body].join("\n\n") + "\n", "text/markdown");
}
