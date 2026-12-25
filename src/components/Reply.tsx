import { memo, useState } from "react";
import { Check, CodeXml, Download, Eye, LoaderCircle, Package, Square, Upload } from "lucide-react";
import JSZip from "jszip";
import { GitHubDialog } from "./Dialogs";
import { CodeBlock, Markdown } from "../lib/markdown";
import { fileName, previewOf, splitReply, type CodeFile } from "../lib/project";
import { download } from "../pages/Templates";

interface Props {
  text: string;
  title: string;
  model?: string;
  zip: boolean;
  live?: boolean;
  onPreview: (html: string) => void;
}

export const Reply = memo(function Reply({ text, title, model, zip, live, onPreview }: Props) {
  if (!zip) return <Markdown text={text} onPreview={onPreview} live={live} />;
  const { parts, files } = splitReply(text);
  return (
    <>
      {parts.map((part, i) =>
        typeof part === "string" ? (
          part.trim() && <Markdown key={i} text={part.trim()} onPreview={onPreview} live={live && i === parts.length - 1} />
        ) : (
          <Step key={i} file={part} live={live} />
        ),
      )}
      {!live && files.length > 0 && <ZipCard title={title} model={model} files={files} onPreview={onPreview} />}
    </>
  );
});

function Step({ file, live }: { file: CodeFile; live?: boolean }) {
  return (
    <div className="anim-up my-2 flex items-center gap-2">
      {!file.open ? (
        <Check size={14} className="text-accent" />
      ) : live ? (
        <LoaderCircle size={14} className="animate-spin text-accent" />
      ) : (
        <Square size={12} className="text-mute" />
      )}
      <span className="min-w-0 truncate font-mono text-[13px]">{file.name}</span>
      <span className="shrink-0 text-xs tabular-nums text-mute">
        {file.code.split("\n").length} lines{file.open && !live ? " · unfinished" : ""}
      </span>
    </div>
  );
}

function ZipCard({ title, model, files, onPreview }: { title: string; model?: string; files: CodeFile[]; onPreview: (html: string) => void }) {
  const [github, setGithub] = useState(false);
  const [code, setCode] = useState(false);
  const page = previewOf(files);
  const name = fileName(title);

  const contents = async () => ({
    ...Object.fromEntries(files.map((f) => [f.name, f.code])),
    "README.md": `# ${title}\n\nCreated with Forma${model ? ` using ${model}` : ""}.\n\n${files.map((f) => `- ${f.name}`).join("\n")}\n`,
  });

  const save = async () => {
    const zip = new JSZip();
    Object.entries(await contents()).forEach(([file, data]) => zip.file(file, data));
    download(`${name}.zip`, await zip.generateAsync({ type: "blob" }), "application/zip");
  };

  return (
    <div className="my-2 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-card px-3 py-2.5">
      <div className="flex min-w-0 items-center gap-2.5">
        <Package size={20} className="shrink-0 text-accent" />
        <div className="min-w-0">
          <div className="truncate text-sm font-medium">{name}.zip</div>
          <div className="truncate text-[11px] text-mute">{[...files.map((f) => f.name), "README.md"].join(" · ")}</div>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {page && (
          <button onClick={() => onPreview(page)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs transition hover:border-accent">
            <Eye size={13} /> Open
          </button>
        )}
        <button aria-expanded={code} onClick={() => setCode((v) => !v)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs transition hover:border-accent">
          <CodeXml size={13} /> {code ? "Hide code" : "View code"}
        </button>
        <button onClick={save} className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-black">
          <Download size={13} /> ZIP
        </button>
        <button onClick={() => setGithub(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs transition hover:border-accent">
          <Upload size={13} /> GitHub
        </button>
      </div>
      {github && <GitHubDialog title={title} getFiles={contents} onClose={() => setGithub(false)} />}
      {code && (
        <div className="w-full min-w-0">
          {files.map((f) => (
            <CodeBlock key={f.name} code={f.code} lang={f.lang} name={f.name} />
          ))}
        </div>
      )}
    </div>
  );
}
