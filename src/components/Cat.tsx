import catUrl from "../assets/cat.png";
import { streaks, usageStore, useStore, weekDays } from "../lib/store";

export function CatHead({ size = 48 }: { size?: number; paws?: boolean }) {
  return <img src={catUrl} width={size} height={size} alt="" draggable={false} className="cat float select-none" style={{ width: size, height: size }} />;
}

export function Streak({ size = 34, showCount = true }: { size?: number; showCount?: boolean }) {
  const usage = useStore(usageStore);
  const days = weekDays(usage);
  const { current } = streaks(usage);
  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <CatHead size={size} />
        {showCount && (
          <span className="absolute -bottom-1 -right-1 grid h-4 min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold text-black">
            {current}
          </span>
        )}
      </div>
      <div className="flex gap-1">
        {days.map((d, i) => (
          <span
            key={i}
            title={d.key}
            className={`grid h-[18px] w-[18px] place-items-center rounded-[5px] text-[9px] font-bold transition ${
              d.active ? "bg-accent text-black" : "bg-line text-mute"
            } ${d.today ? "ring-1 ring-accent/70" : ""}`}
          >
            {d.label}
          </span>
        ))}
      </div>
    </div>
  );
}
