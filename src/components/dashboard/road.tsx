import type { LucideIcon } from "lucide-react";
import { Prop } from "@/components/mission/map-scenery";
import { Token } from "@/components/mission/mission-map";
import { worldOf } from "./world-scene";
const x = (i: number) => (i % 2 ? 63 : 37), mid = (i: number) => (x(i) + x(i + 1)) / 2;
/** One piece of a road that runs down the page. Pieces below each other join up. The row around it sets --w and .map-world. */
export function RoadPiece({ position, index, last, icon, state, pin, reached, onward }: { position: number; index: number; last: boolean; icon: LucideIcon; state: "done" | "open" | "locked"; pin?: string; reached: boolean; onward: boolean }) {
  const w = worldOf(position), i = index;
  const top = i ? `M${mid(i - 1)} 0C${mid(i - 1)} 25 ${x(i)} 25 ${x(i)} 50` : "", bottom = last ? "" : `M${x(i)} 50C${x(i)} 75 ${mid(i)} 75 ${mid(i)} 100`;
  const road = (d: string, travelled: boolean) => d && <>{[["var(--road-edge)", 24], ["var(--card)", 18], [travelled ? "var(--w)" : "var(--border)", travelled ? 10 : 3]].map(([c, s], k) => <path key={k} d={d} stroke={c as string} strokeWidth={s} vectorEffect="non-scaling-stroke" className={k === 2 && !travelled ? "[stroke-dasharray:2_12]" : undefined} />)}</>;
  return (
    <div className="relative overflow-hidden">
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full"><path d={w.hills[0]} fill="var(--hill-1)" /><path d={w.hills[1]} fill="var(--hill-2)" /></svg>
      <div aria-hidden className="hidden sm:block"><Prop kind={w.props[0]} style={{ left: `${100 - x(i)}%`, top: "14%" }} /><Prop kind={w.props[1]} style={{ left: `${100 - x(i) + (i % 2 ? -12 : 12)}%`, top: "66%" }} /></div>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" className="absolute inset-0 h-full w-full">{road(top, reached)}{road(bottom, onward)}</svg>
      <span className="absolute top-1/2 -translate-x-1/2 -translate-y-9" style={{ left: `${x(i)}%` }}>
        {pin && <><span aria-hidden className="map-pulse absolute inset-0 rounded-full bg-(--w)" /><span aria-hidden className="map-pin absolute -top-11 left-1/2 z-10 -ml-[18px] grid size-9 place-items-center rounded-full rounded-br-none border-2 border-card bg-foreground font-display text-sm font-semibold text-background"><span className="-rotate-45">{pin}</span></span></>}
        <Token shape="oval" icon={icon} state={state} />
      </span>
    </div>
  );
}
