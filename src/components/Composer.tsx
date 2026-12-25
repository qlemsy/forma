import { FileText, X } from "lucide-react";
import type { Attachment } from "../lib/files";
import type { Model } from "../lib/models";
import { settingsStore, useStore } from "../lib/store";
import { count, fileTokens, inputCost, usd } from "../lib/usage";

const HEAVY = 20_000;

export function FileChips({ files, model, onRemove }: { files: Attachment[]; model?: Model; onRemove: (i: number) => void }) {
  if (!files.length) return null;
  const total = fileTokens(files);
  const cost = model ? inputCost(model, total) : null;
  const tooBig = !!model?.ctx && total > model.ctx;
  return (
    <div className="px-3 pt-3">
      <div className="flex flex-wrap gap-2">
        {files.map((f, i) => (
          <div key={i} className="flex items-center gap-1.5 rounded-lg border border-line bg-card py-1 pl-1.5 pr-1 text-xs">
            {f.kind === "image" ? <img src={`data:${f.mime};base64,${f.data}`} alt="" className="h-8 w-8 rounded object-cover" /> : <FileText size={15} />}
            <span className="max-w-[140px] truncate">{f.name}</span>
            <span className="text-[10px] tabular-nums text-mute">~{count(f.tokens ?? 0)} tok</span>
            <button onClick={() => onRemove(i)} title="Remove" className="rounded p-0.5 text-mute hover:text-ink">
              <X size={13} />
            </button>
          </div>
        ))}
      </div>
      {(total > HEAVY || tooBig) && (
        <div role="alert" className="mt-2 rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-400">
          {tooBig
            ? `These files are about ${count(total)} tokens, more than ${model!.name} can read.`
            : `Heavy attachment: about ${count(total)} tokens${cost ? ` (≈ ${usd(cost)})` : ""}, sent again with every following message.`}
        </div>
      )}
    </div>
  );
}

export function DeliveryToggle() {
  const { delivery } = useStore(settingsStore);
  return (
    <div className="flex items-center gap-2">
      Get code as
      <div className="flex rounded-full border border-line bg-panel p-0.5">
        {(["zip", "code"] as const).map((d) => (
          <button
            key={d}
            aria-pressed={delivery === d}
            onClick={() => settingsStore.set((s) => ({ ...s, delivery: d }))}
            className={`rounded-full px-3 py-0.5 transition ${delivery === d ? "bg-line text-ink" : "hover:text-ink"}`}
          >
            {d === "zip" ? "ZIP" : "Code"}
          </button>
        ))}
      </div>
    </div>
  );
}
