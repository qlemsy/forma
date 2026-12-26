import { useState, type ReactNode } from "react";
import hljs from "highlight.js/lib/core";
import xml from "highlight.js/lib/languages/xml";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import css from "highlight.js/lib/languages/css";
import python from "highlight.js/lib/languages/python";
import json from "highlight.js/lib/languages/json";
import bash from "highlight.js/lib/languages/bash";
import lua from "highlight.js/lib/languages/lua";
import java from "highlight.js/lib/languages/java";
import yaml from "highlight.js/lib/languages/yaml";
import JSZip from "jszip";
import { Check, Copy, Download, Eye, Play } from "lucide-react";
import { RunOutput } from "../components/RunOutput";
import { canRun } from "./runner";

hljs.registerLanguage("xml", xml);
hljs.registerLanguage("html", xml);
hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("js", javascript);
hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("ts", typescript);
hljs.registerLanguage("css", css);
hljs.registerLanguage("python", python);
hljs.registerLanguage("py", python);
hljs.registerLanguage("json", json);
hljs.registerLanguage("bash", bash);
hljs.registerLanguage("sh", bash);
hljs.registerLanguage("lua", lua);
hljs.registerLanguage("luau", lua);
hljs.registerLanguage("java", java);
hljs.registerLanguage("yaml", yaml);

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function highlight(code: string, lang: string) {
  try {
    return hljs.getLanguage(lang) ? hljs.highlight(code, { language: lang }).value : esc(code);
  } catch {
    return esc(code);
  }
}

export function CopyButton({ text, className = "" }: { text: string; className?: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setOk(true);
        setTimeout(() => setOk(false), 1400);
      }}
      className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute transition hover:bg-line hover:text-ink ${className}`}
    >
      {ok ? <Check size={13} className="text-accent" /> : <Copy size={13} />}
      {ok ? "Copied" : "Copy"}
    </button>
  );
}

function DownloadZipButton({ html }: { html: string }) {
  const [error, setError] = useState("");

  async function download() {
    setError("");
    try {
      const zip = new JSZip();
      zip.file("index.html", html);
      const blob = await zip.generateAsync({ type: "blob" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "website.zip";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <>
      <button
        onClick={download}
        className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute transition hover:bg-line hover:text-ink"
      >
        <Download size={13} /> Download
      </button>
      {error && <span role="alert" className="text-xs text-red-400">{error}</span>}
    </>
  );
}

export function CodeBlock({
  code,
  lang,
  name,
  onPreview,
  live,
}: {
  code: string;
  lang: string;
  name?: string;
  onPreview?: (html: string) => void;
  live?: boolean;
}) {
  const [ran, setRan] = useState<{ code: string; n: number } | null>(null);
  const isHtml = /^(html|xml)$/i.test(lang);
  const canDownload = /^html$/i.test(lang);
  return (
    <div className="my-3 overflow-hidden rounded-xl border border-line bg-[#0b0b0c]">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-b border-line px-2.5 py-1.5 sm:px-3">
        <span className="min-w-0 max-w-full truncate font-mono text-xs text-mute">{name || lang || "text"}</span>
        <div className="flex shrink-0 flex-wrap items-center gap-0.5 sm:gap-1">
          {canDownload && !live && <DownloadZipButton html={code} />}
          {canRun(lang) && !live && (
            <button
              onClick={() => setRan((r) => ({ code, n: (r?.n ?? 0) + 1 }))}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-accent transition hover:bg-line"
            >
              <Play size={12} fill="currentColor" /> Run
            </button>
          )}
          {isHtml && onPreview && !live && (
            <button
              onClick={() => onPreview(code)}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-accent transition hover:bg-line"
            >
              <Eye size={13} /> Preview
            </button>
          )}
          <CopyButton text={code} />
        </div>
      </div>
      <pre className="overflow-x-auto p-3 font-mono text-[13px] leading-relaxed">
        <code className="hljs" dangerouslySetInnerHTML={{ __html: highlight(code, lang.toLowerCase()) }} />
        {live && <span aria-hidden className="stream-caret" />}
      </pre>
      {ran && <RunOutput key={ran.n} code={ran.code} onClose={() => setRan(null)} />}
    </div>
  );
}

function inline(s: string, k: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`|\*\*[^*]+\*\*|\[[^\]]+\]\(https?:[^)]+\))/g;
  let last = 0;
  let i = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const t = m[0];
    const key = `${k}-${i++}`;
    if (t[0] === "`")
      out.push(
        <code key={key} className="rounded bg-line px-1.5 py-0.5 font-mono text-[0.85em]">
          {t.slice(1, -1)}
        </code>,
      );
    else if (t.startsWith("**")) out.push(<strong key={key}>{t.slice(2, -2)}</strong>);
    else {
      const [, label, url] = /\[([^\]]+)\]\(([^)]+)\)/.exec(t)!;
      out.push(
        <a key={key} href={url} target="_blank" rel="noreferrer" className="text-accent underline underline-offset-2">
          {label}
        </a>,
      );
    }
    last = m.index + t.length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

function blocks(text: string, k: string, caret = false): ReactNode[] {
  const nodes: ReactNode[] = [];
  const lines = text.split("\n");
  let para: string[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let lastKind: "para" | "list" | "heading" | null = null;
  let n = 0;
  const cursor = caret ? <span aria-hidden className="stream-caret" /> : null;
  const flushPara = (withCaret = false) => {
    if (para.length) {
      nodes.push(
        <p key={`${k}p${n++}`} className="my-2 leading-relaxed">
          {inline(para.join(" "), `${k}i${n}`)}
          {withCaret && cursor}
        </p>,
      );
      lastKind = "para";
    }
    para = [];
  };
  const flushList = (withCaret = false) => {
    if (!list) return;
    const Tag = list.ordered ? "ol" : "ul";
    const items = list.items;
    nodes.push(
      <Tag key={`${k}l${n++}`} className={`my-2 space-y-1 pl-5 ${list.ordered ? "list-decimal" : "list-disc"}`}>
        {items.map((it, i) => (
          <li key={i}>
            {inline(it, `${k}li${n}${i}`)}
            {withCaret && i === items.length - 1 && cursor}
          </li>
        ))}
      </Tag>,
    );
    lastKind = "list";
    list = null;
  };
  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const h = /^(#{1,3})\s+(.*)$/.exec(line);
    const ul = /^\s*[-*]\s+(.*)$/.exec(line);
    const ol = /^\s*\d+\.\s+(.*)$/.exec(line);
    const isLast = idx === lines.length - 1;
    if (h) {
      flushPara();
      flushList();
      const size = ["text-xl", "text-lg", "text-base"][h[1].length - 1];
      nodes.push(
        <div key={`${k}h${n++}`} className={`mb-1 mt-4 font-semibold ${size}`}>
          {inline(h[2], `${k}hi${n}`)}
          {caret && isLast && cursor}
        </div>,
      );
      lastKind = "heading";
    } else if (ul || ol) {
      flushPara();
      const ordered = !!ol;
      if (list && list.ordered !== ordered) flushList();
      list = list ?? { ordered, items: [] };
      list.items.push((ul ?? ol)![1]);
    } else if (!line.trim()) {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line);
    }
  }
  if (para.length) flushPara(caret);
  else if (list) flushList(caret);
  else if (caret && lastKind !== "heading") nodes.push(<span key={`${k}c`} aria-hidden className="stream-caret" />);
  return nodes;
}

export function Markdown({ text, onPreview, live }: { text: string; onPreview?: (html: string) => void; live?: boolean }) {
  const parts = text.split(/```/);
  return (
    <div className="text-[15px]">
      {parts.map((part, i) => {
        const isLast = i === parts.length - 1;
        if (i % 2 === 0) return <div key={i}>{blocks(part, `b${i}`, Boolean(live && isLast))}</div>;
        const nl = part.indexOf("\n");
        const [lang] = (nl === -1 ? "" : part.slice(0, nl)).trim().split(/[\s:]+/);
        const code = (nl === -1 ? part : part.slice(nl + 1)).replace(/\n$/, "");
        return <CodeBlock key={i} code={code} lang={lang} onPreview={onPreview} live={Boolean(live && isLast)} />;
      })}
    </div>
  );
}
