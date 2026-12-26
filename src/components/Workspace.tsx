import { useEffect, useState } from "react";
import { Check, Copy, Download, Package, Upload } from "lucide-react";
import { GitHubDialog } from "./Dialogs";
import { duration, Status } from "./Status";
import type { Job } from "../lib/aiService";
import { highlight } from "../lib/markdown";
import { fileName, projectFiles, VIEWER, viewerPage, zipList, zipProject, type Version } from "../lib/project";
import type { Project } from "../lib/store";
import { download } from "../pages/Templates";
import { count, est, usageLabel } from "../lib/usage";

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "model-viewer": DetailedHTMLProps<HTMLAttributes<HTMLElement>, HTMLElement> & {
        src?: string;
        "camera-controls"?: boolean;
        "auto-rotate"?: boolean;
      };
    }
  }
}

function loadViewer() {
  if (document.querySelector(`script[src="${VIEWER}"]`)) return;
  const s = document.createElement("script");
  s.type = "module";
  s.src = VIEWER;
  s.onerror = () => s.remove();
  document.head.append(s);
}

const action = "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-mute transition hover:bg-line hover:text-ink";

interface Props {
  project: Project;
  list: Version[];
  index: number;
  onIndex: (i: number) => void;
  job?: Job;
}

export function Workspace({ project, list, index, onIndex, job }: Props) {
  const [tab, setTab] = useState<"preview" | "code">("preview");
  const [copied, setCopied] = useState(false);
  const [github, setGithub] = useState(false);
  const [error, setError] = useState("");
  const version: Version | undefined = list[index];
  const running = job?.running;
  const streaming = running && job.kind === "code" ? (job.partial ?? "") : "";
  const code = streaming || (version ? (version.type === "code" ? version.value : viewerPage(project.name)) : "");
  const mesh = version?.type === "mesh";

  useEffect(loadViewer, []);
  useEffect(() => {
    if (!running) setTab("preview");
  }, [running]);

  const copy = () =>
    navigator.clipboard?.writeText(code).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => setError("The browser did not allow copying"),
    );

  const attempt = async (work: () => Promise<void>) => {
    setError("");
    try {
      await work();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const save = () =>
    attempt(async () => {
      if (!version) return;
      if (version.type === "code") return download(`${fileName(project.name)}.html`, version.value);
      const res = await fetch(version.value).catch(() => null);
      if (!res?.ok) throw new Error("Could not download the 3D file. Its link may have expired, generate it again.");
      download(`${fileName(project.name)}.glb`, await res.blob(), "model/gltf-binary");
    });

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <div className="flex min-h-[260px] flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-card">
        <div className="flex flex-wrap items-center justify-between gap-1 border-b border-line px-2 py-1.5">
          <div className="flex rounded-lg bg-line p-0.5">
            {(["preview", "code"] as const).map((t) => (
              <button key={t} onClick={() => setTab(t)} className={`rounded-md px-3 py-1 text-xs capitalize transition ${tab === t ? "bg-bg text-ink" : "text-mute"}`}>
                {t}
              </button>
            ))}
          </div>
          {list.length > 1 && (
            <div className="order-3 flex w-full gap-1 overflow-x-auto sm:order-none sm:w-auto sm:max-w-[40%]">
              {list.map((v, i) => (
                <button key={i} title={v.prompt} onClick={() => onIndex(i)} className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] ${i === index ? "bg-accent/15 text-accent" : "text-mute"}`}>
                  v{i + 1}
                </button>
              ))}
            </div>
          )}
          <div className="flex shrink-0">
            <button onClick={copy} disabled={!code} className={action}>
              {copied ? <Check size={13} /> : <Copy size={13} />} Copy
            </button>
            <button onClick={save} disabled={!version} className={action} title={mesh ? "Download .glb" : "Download .html"}>
              <Download size={13} /> {mesh ? ".glb" : ".html"}
            </button>
          </div>
        </div>

        <div className="relative min-h-0 flex-1">
          {tab === "code" ? (
            <pre className="absolute inset-0 overflow-auto bg-[#0b0b0c] p-3 font-mono text-[12.5px] leading-relaxed text-[#d4d4d8]">
              {streaming || !code ? <code>{code}</code> : <code className="hljs" dangerouslySetInnerHTML={{ __html: highlight(code, "html") }} />}
            </pre>
          ) : version?.type === "code" ? (
            <iframe key={index} title="preview" srcDoc={version.value} sandbox="allow-scripts allow-forms allow-modals allow-pointer-lock" className="anim-fade absolute inset-0 h-full w-full bg-white" />
          ) : version ? (
            <model-viewer key={version.value} src={version.value} camera-controls auto-rotate style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
          ) : null}
          {running && (tab === "preview" || !code) && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-card/90 px-4">
              {job.kind === "mesh" ? (
                <>
                  {job.image && <img src={job.image} alt="" className="h-32 w-32 rounded-xl object-cover" />}
                  <span className="shimmer text-sm">{job.status}</span>
                  <Elapsed since={job.since} />
                </>
              ) : (
                <>
                  <Status since={job.since} request={`${project.kind} ${job.prompt}`} text={streaming ? "```" : ""} activity={job.activity} />
                  <span className="text-[11px] tabular-nums text-mute">
                    ~{count(job.input ?? 0)} in · ~{count(est(streaming))} out
                  </span>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {version && !running && (
        <div className="anim-up flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-panel px-3 py-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <Package size={20} className="shrink-0 text-accent" />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium">{fileName(project.name)}.zip</div>
              <div className="truncate text-[11px] text-mute">
                {zipList(version).join(" · ")}
                {version.ms !== undefined && ` · worked for ${duration(version.ms)}`}
              </div>
              {version.usage && <div className="text-[11px] tabular-nums text-mute">{usageLabel(version.usage)}</div>}
            </div>
          </div>
          <div className="flex gap-1.5">
            <button
              onClick={() => attempt(async () => download(`${fileName(project.name)}.zip`, await zipProject(project, version), "application/zip"))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-black"
            >
              <Download size={13} /> ZIP
            </button>
            <button onClick={() => setGithub(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-xs transition hover:border-accent">
              <Upload size={13} /> GitHub
            </button>
          </div>
        </div>
      )}
      {error && <div className="text-center text-xs text-red-400">{error}</div>}
      {github && version && <GitHubDialog title={project.name} getFiles={() => projectFiles(project, version)} onClose={() => setGithub(false)} />}
    </div>
  );
}

function Elapsed({ since }: { since: number }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  return <span className="text-xs tabular-nums text-mute">{duration(Date.now() - since)}</span>;
}
