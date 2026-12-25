import JSZip from "jszip";
import { cleanGameHtml } from "./aiService";
import type { ChatMsg, Project } from "./store";

export interface Version {
  type: "code" | "mesh";
  /** HTML source for code, the file address for 3D. */
  value: string;
  prompt: string;
  model: string;
  ms?: number;
  usage?: ChatMsg["usage"];
}

export function versions(messages: ChatMsg[]): Version[] {
  const out: Version[] = [];
  let prompt = "";
  for (const m of messages) {
    if (m.role === "user") prompt = m.content;
    else if (!m.error) {
      const mesh = m.mesh || /^https:\/\/\S+$/.test(m.content);
      const value = mesh ? m.content : cleanGameHtml(m.content);
      if (value) out.push({ type: mesh ? "mesh" : "code", value, prompt, model: m.model ?? "", ms: m.ms, usage: m.usage });
    }
  }
  return out;
}

export const VIEWER = "https://cdn.jsdelivr.net/npm/@google/model-viewer@4.4.0/dist/model-viewer.min.js";

export const viewerPage = (title: string) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title.replace(/[<>&]/g, "")}</title>
  <script type="module" src="${VIEWER}"></script>
  <style>html,body{margin:0;height:100%;background:#111}model-viewer{width:100%;height:100%}</style>
</head>
<body>
  <model-viewer src="model.glb" camera-controls auto-rotate></model-viewer>
</body>
</html>
`;

export const fileName = (s: string) => s.replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || "project";

const readme = (project: Project, v: Version) => `# ${project.name}

${v.type === "mesh" ? "3D model" : project.kind === "Other" ? "Project" : project.kind} generated with Forma using ${v.model}.

## Run
${v.type === "mesh" ? "Browsers do not load the model from a local file. Publish the folder with GitHub Pages or run `npx serve` inside it." : "Open index.html in a browser."}

## Publish with GitHub Pages
Repository Settings, Pages, Deploy from a branch, main, / (root).
`;

export const zipList = (v: Version) => (v.type === "mesh" ? ["index.html", "model.glb", "README.md"] : ["index.html", "README.md"]);

export async function projectFiles(project: Project, v: Version): Promise<Record<string, string | Uint8Array>> {
  const out: Record<string, string | Uint8Array> = { "README.md": readme(project, v) };
  if (v.type === "code") out["index.html"] = v.value;
  else {
    const res = await fetch(v.value).catch(() => null);
    if (!res?.ok) throw new Error("Could not download the 3D file. Its link may have expired, generate it again.");
    out["index.html"] = viewerPage(project.name);
    out["model.glb"] = new Uint8Array(await res.arrayBuffer());
  }
  return out;
}

export async function zipProject(project: Project, v: Version) {
  const zip = new JSZip();
  Object.entries(await projectFiles(project, v)).forEach(([name, data]) => zip.file(name, data));
  return zip.generateAsync({ type: "blob" });
}

/** Opens untrusted HTML in a new tab without giving it access to this site's storage. */
export function openSandboxed(html: string) {
  const doc = html.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
  const page = `<!doctype html><meta charset="utf-8"><title>Preview</title><style>html,body{margin:0;height:100%}iframe{border:0;width:100%;height:100%}</style><iframe sandbox="allow-scripts allow-forms allow-modals" srcdoc="${doc}"></iframe>`;
  window.open(URL.createObjectURL(new Blob([page], { type: "text/html" })), "_blank");
}

export interface CodeFile {
  name: string;
  code: string;
  lang: string;
  open: boolean;
}

const NAMES: Record<string, string> = {
  html: "index.html", css: "style.css", javascript: "script.js", js: "script.js", jsx: "App.jsx", typescript: "main.ts", ts: "main.ts", tsx: "App.tsx",
  python: "main.py", py: "main.py", json: "data.json", lua: "script.lua", java: "Main.java", yaml: "config.yml", yml: "config.yml",
  bash: "script.sh", sh: "script.sh", bat: "script.bat", sql: "query.sql", c: "main.c", cpp: "main.cpp", csharp: "Program.cs", cs: "Program.cs", go: "main.go", rust: "main.rs", php: "index.php",
};
const SHELL = /^(|bash|sh|shell|console|cmd|powershell|text|txt)$/;
const PATH = /^([\w-][\w.-]*\/)*[\w-][\w.-]*\.\w+$/;

/** Separates a reply into text and project files, in order. Short commands stay in the text. */
export function splitReply(reply: string) {
  const chunks = reply.split("```");
  const parts: (string | CodeFile)[] = [];
  const files: CodeFile[] = [];
  const say = (text: string) => {
    const last = parts.length - 1;
    if (typeof parts[last] === "string") parts[last] += text;
    else parts.push(text);
  };
  chunks.forEach((chunk, i) => {
    if (i % 2 === 0) return say(chunk);
    const open = i === chunks.length - 1;
    const nl = chunk.indexOf("\n");
    if (nl === -1) return open ? undefined : say("```" + chunk + "```");
    const [lang, given] = chunk.slice(0, nl).trim().split(/[\s:]+/);
    const kind = lang.toLowerCase();
    const code = chunk.slice(nl + 1).replace(open ? /\n`{0,2}$/ : /\n$/, "");
    if (SHELL.test(kind) && code.split("\n").length <= 3) return say("```" + chunk + "```");
    const base = given && PATH.test(given) ? given : (NAMES[kind] ?? "file.txt");
    let name = base;
    for (let n = 2; files.some((f) => f.name === name); n++) name = base.replace(/\.\w+$/, `-${n}$&`);
    const file = { name, code, lang: kind, open };
    files.push(file);
    parts.push(file);
  });
  return { parts, files };
}

/** What the model is writing right now, read from the unfinished file. */
export function currentStep(reply: string) {
  const file = splitReply(reply).files.at(-1);
  if (!file?.open) return null;
  const { code, lang } = file;
  const inside = (tag: string) => code.lastIndexOf(`<${tag}`) > code.lastIndexOf(`</${tag}`);
  const unit = [...code.slice(-3000).matchAll(/\b(?:function|def|class)\s+(\w+)/g)].at(-1)?.[1];
  let doing = unit ? `working on ${unit}` : "";
  if (lang === "css") doing = "styling";
  if (lang === "html") doing = inside("style") ? "styling" : inside("script") ? doing || "adding the logic" : code.includes("<body") ? "building the layout" : "setting up the page";
  return `Writing ${file.name}${doing ? `: ${doing}` : ""}`;
}

/** The HTML file with its neighbouring CSS and JavaScript inlined, so it can run in the preview. */
export function previewOf(files: CodeFile[]) {
  const page = files.find((f) => f.name === "index.html") ?? files.find((f) => f.name.endsWith(".html"));
  if (!page) return null;
  const find = (ref: string) => files.find((f) => f !== page && f.name === ref.replace(/^\.?\//, ""));
  return page.code
    .replace(/<link\b[^>]*href=["']([^"']+\.css)["'][^>]*>/gi, (tag, ref: string) => {
      const file = find(ref);
      return file ? `<style>${file.code}</style>` : tag;
    })
    .replace(/<script\b[^>]*src=["']([^"']+\.js)["'][^>]*>\s*<\/script>/gi, (tag, ref: string) => {
      const file = find(ref);
      return file ? `<script>addEventListener("DOMContentLoaded",()=>{${file.code}\n})</script>` : tag;
    });
}
