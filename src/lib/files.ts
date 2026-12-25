export interface Attachment {
  name: string;
  kind: "image" | "pdf" | "text";
  mime: string;
  data?: string;
  text?: string;
  tokens?: number;
}

export const MAX_FILES = 5;
export const ACCEPT =
  "image/*,.pdf,.txt,.md,.csv,.json,.xml,.yml,.yaml,.html,.css,.js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.h,.cs,.go,.rs,.php,.rb,.lua,.sql,.sh,.bat,.ps1,.ini,.toml,.log";

const MB = 1024 * 1024;

const base64 = (file: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(new Error("Could not read the file"));
    r.readAsDataURL(file);
  });

async function image(file: File): Promise<Attachment> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1568 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff";
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return { name: file.name, kind: "image", mime: "image/jpeg", data: c.toDataURL("image/jpeg", 0.85).split(",")[1], tokens: Math.ceil((c.width * c.height) / 750) };
}

export async function readAttachment(file: File): Promise<Attachment> {
  if (file.type.startsWith("video/")) throw new Error("Video files are not supported");
  if (file.size > 10 * MB) throw new Error(`${file.name} is larger than 10 MB`);
  if (file.type.startsWith("image/")) {
    return image(file).catch(() => {
      throw new Error(`${file.name}: this image format is not supported`);
    });
  }
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name))
  {
    const data = await base64(file);
    // Pages hidden inside compressed objects cannot be counted, so the size is the fallback.
    const pages = atob(data).match(/\/Type\s*\/Page(?![A-Za-z])/g)?.length;
    return { name: file.name, kind: "pdf", mime: "application/pdf", data, tokens: pages ? pages * 2000 : Math.max(2000, Math.ceil(file.size / 60)) };
  }
  if (file.size > 200 * 1024) throw new Error(`${file.name}: text files must be under 200 KB`);
  const text = await file.text();
  if (text.includes("\0")) throw new Error(`${file.name}: this file type is not supported`);
  return { name: file.name, kind: "text", mime: "text/plain", text, tokens: Math.ceil(text.length / 4) };
}

export function withText(content: string, files: Attachment[] = []) {
  const extra = files.flatMap((f) => {
    if (f.kind === "text") return [`File "${f.name}":\n\`\`\`\n${f.text}\n\`\`\``];
    return f.data ? [] : [`[The attached file "${f.name}" is no longer available]`];
  });
  return [content, ...extra].filter(Boolean).join("\n\n");
}
