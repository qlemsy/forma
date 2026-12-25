import { useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { formatOffset, getActivity, tokensPerSec, type ActivityState } from "../lib/activity";
import { currentStep } from "../lib/project";

export function duration(ms: number) {
  const s = Math.max(1, Math.round(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
}

function realLabel(text: string, activity?: ActivityState): string {
  if (text.split("```").length % 2 === 0) return currentStep(text) ?? "Writing code";
  if (!activity) return text ? "Streaming response" : "Waiting for server response";

  const { phase, provider, model, host, httpStatus, attempt, maxAttempts, thoughtChars, thoughtTokens, keepAlives } = activity;
  const target = host ? `${model} via ${host}` : model;

  if (phase === "retrying") return `Switching to ${model} (attempt ${attempt}/${maxAttempts})`;
  if (phase === "connecting") return attempt > 1 ? `Connecting to ${provider} (${attempt}/${maxAttempts})` : `Connecting to ${provider}`;
  if (phase === "waiting") {
    if (keepAlives > 0) return `Queued on ${host ?? provider} (keep-alive #${keepAlives})`;
    return httpStatus ? `Waiting for ${target} (HTTP ${httpStatus})` : `Waiting for ${target}`;
  }
  if (phase === "thinking") {
    const t = thoughtTokens ?? Math.ceil(thoughtChars / 4);
    return t > 0 ? `Reasoning (${t} tokens)` : `Model is reasoning`;
  }
  if (phase === "streaming") return `Streaming from ${target}`;
  if (phase === "done") return `Completed with ${target}`;
  if (phase === "error") return `Request failed (${target})`;
  return `Waiting for ${target}`;
}

export function ActivityDetails({ activity, now }: { activity: ActivityState; now?: number }) {
  const thoughtBox = useRef<HTMLPreElement>(null);
  const tps = tokensPerSec(activity, now);
  const outEst = activity.outputTokens ?? Math.ceil(activity.outputChars / 4);
  const thoughtEst = activity.thoughtTokens ?? Math.ceil(activity.thoughtChars / 4);

  useEffect(() => {
    const el = thoughtBox.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [activity.thoughtText]);

  return (
    <div className="anim-fade mt-2 max-w-xl rounded-xl border border-line bg-panel/95 p-3 text-left text-xs shadow-lg shadow-black/25">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2">
        <div className="min-w-0">
          <span className="font-medium text-ink">{activity.model}</span>
          <span className="text-mute">
            {" "}
            · {activity.provider}
            {activity.host ? ` → ${activity.host}` : ""}
          </span>
        </div>
        {activity.maxAttempts > 1 && (
          <span className="shrink-0 rounded bg-line px-1.5 py-0.5 text-[10px] tabular-nums text-mute">
            attempt {activity.attempt}/{activity.maxAttempts}
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] tabular-nums text-mute">
        {activity.httpStatus !== undefined && (
          <span>
            HTTP <span className={activity.httpStatus < 400 ? "text-accent" : "text-amber-400"}>{activity.httpStatus}</span>
          </span>
        )}
        {activity.connectMs !== undefined && <span>Connect {(activity.connectMs / 1000).toFixed(2)}s</span>}
        {activity.ttftMs !== undefined && <span>TTFB {(activity.ttftMs / 1000).toFixed(2)}s</span>}
        {tps !== null && <span>{tps.toFixed(1)} tok/s</span>}
        <span>
          {activity.inputTokens.toLocaleString("en-US")} in · {outEst.toLocaleString("en-US")} out
          {thoughtEst > 0 ? ` (${thoughtEst.toLocaleString("en-US")} reasoning)` : ""}
        </span>
      </div>

      {activity.thoughtText && (
        <div className="mt-2.5">
          <div className="mb-1 text-[10px] uppercase tracking-wider text-mute">Model thoughts (live)</div>
          <pre
            ref={thoughtBox}
            className="max-h-36 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-line bg-bg/80 p-2 font-mono text-[11px] leading-relaxed text-ink/85"
          >
            {activity.thoughtText}
          </pre>
        </div>
      )}

      <div className="mt-2.5">
        <div className="mb-1 text-[10px] uppercase tracking-wider text-mute">Activity log</div>
        <div className="max-h-40 space-y-1 overflow-y-auto font-mono text-[11px]">
          {activity.events.map((ev, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="shrink-0 tabular-nums text-mute/80">{formatOffset(ev.at)}</span>
              <span
                className={
                  ev.kind === "error"
                    ? "text-red-300"
                    : ev.kind === "warn"
                      ? "text-amber-400"
                      : ev.kind === "ok"
                        ? "text-accent"
                        : "text-ink/85"
                }
              >
                {ev.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Status({
  since,
  request: _request,
  text,
  activity,
}: {
  since: number;
  request?: string;
  text: string;
  activity?: ActivityState;
}) {
  const [now, setNow] = useState(Date.now());
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const label = realLabel(text, activity);
  const elapsed = Math.max(0, now - since);
  const canInspect = Boolean(activity);
  const hasWarn = activity?.events.some((e) => e.kind === "warn" || e.kind === "error");

  return (
    <div className="inline-flex max-w-full flex-col items-start">
      <button
        type="button"
        disabled={!canInspect}
        aria-expanded={canInspect ? open : undefined}
        onClick={() => canInspect && setOpen((v) => !v)}
        title={canInspect ? "Click to see what the model is doing right now" : undefined}
        className={`group flex items-center gap-2 rounded-lg px-1.5 py-1 -mx-1.5 text-left transition ${
          canInspect ? "cursor-pointer hover:bg-line/60" : "cursor-default"
        }`}
      >
        <span className={`text-sm ${hasWarn ? "text-amber-400" : "shimmer"}`}>{label}</span>
        <span className="dots text-mute">
          <span />
          <span />
          <span />
        </span>
        <span className="text-xs tabular-nums text-mute">{duration(elapsed)}</span>
        {canInspect &&
          (open ? (
            <ChevronDown size={13} className="shrink-0 text-mute group-hover:text-ink" />
          ) : (
            <ChevronRight size={13} className="shrink-0 text-mute group-hover:text-ink" />
          ))}
      </button>
      {open && activity && <ActivityDetails activity={activity} now={now} />}
    </div>
  );
}

/** Clickable "worked for Xs" label on finished replies to inspect that run's real timeline (when recorded this session). */
export function WorkedBadge({ ts, ms }: { ts: number; ms: number }) {
  const [open, setOpen] = useState(false);
  const activity = getActivity(ts);
  if (!activity) return <span>· worked for {duration(ms)}</span>;
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        title="Inspect request timeline, TTFB, host and thoughts"
        className="inline-flex items-center gap-1 rounded px-1 -mx-1 text-mute underline decoration-line underline-offset-2 transition hover:bg-line/50 hover:text-ink"
      >
        <span>· worked for {duration(ms)}</span>
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
      </button>
      {open && (
        <div className="mt-1 w-full">
          <ActivityDetails activity={activity} />
        </div>
      )}
    </>
  );
}
