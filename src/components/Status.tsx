import { useEffect, useState } from "react";
import { currentStep } from "../lib/project";

const BUILD = /site|website|page|app|game|landing|design|layout|\u0441\u0430\u0439\u0442|\u0433\u0440[\u0430\u0438]|\u0434\u0438\u0437\u0430\u0439\u043d|\u043b\u0435\u043d\u0434\u0438\u043d\u0433|\u043f\u0440\u0438\u043b\u043e\u0436\u0435\u043d\u0438/i;
const CODE = /code|script|bug|error|function|plugin|bot|\u043a\u043e\u0434|\u0441\u043a\u0440\u0438\u043f\u0442|\u043e\u0448\u0438\u0431\u043a|\u0431\u043e\u0442|\u043f\u043b\u0430\u0433\u0438\u043d/i;

export function duration(ms: number) {
  const s = Math.max(1, Math.round(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
}

function phrases(request: string, text: string) {
  if (text.split("```").length % 2 === 0) return [currentStep(text) ?? "Writing code"];
  if (text) return ["Writing the answer"];
  if (BUILD.test(request)) return ["Flexing its brain cells", "Designing", "Planning the layout", "Picking colors"];
  if (CODE.test(request)) return ["Flexing its brain cells", "Reading the task", "Planning the code", "Hunting for bugs"];
  return ["Flexing its brain cells", "Thinking it over", "Gathering ideas", "Putting it together"];
}

export function Status({ since, request, text }: { since: number; request: string; text: string }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const list = phrases(request, text);
  const elapsed = Math.max(0, now - since);
  const phrase = list[Math.floor(elapsed / 3000) % list.length];

  return (
    <span className="flex items-center gap-2">
      <span key={phrase} className="anim-fade">
        <span className="shimmer text-sm">{phrase}</span>
      </span>
      <span className="dots text-mute">
        <span />
        <span />
        <span />
      </span>
      <span className="text-xs tabular-nums text-mute">{duration(elapsed)}</span>
    </span>
  );
}
