import type { CSSProperties, ReactNode } from "react";
import { Prop, WORLDS } from "@/components/mission/map-scenery";
import { cn } from "@/lib/utilities/cn";
export const worldOf = (position: number) => WORLDS[(position - 1) % WORLDS.length];
export const worldColor = (position: number) => ({ "--w": worldOf(position).color }) as CSSProperties;
/** The landscape of a level as a background. `props` places scenery: x and y in percent. */
export function WorldScene({ position, locked, props = [], propsClass, className, children }: { position: number; locked?: boolean; props?: [number, number][]; propsClass?: string; className?: string; children?: ReactNode }) {
  const w = worldOf(position);
  return (
    <div style={worldColor(position)} className={cn("map-world relative overflow-hidden", locked && "map-locked", className)}>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full"><path d={w.hills[0]} fill="var(--hill-1)" /><path d={w.hills[1]} fill="var(--hill-2)" /></svg>
      <div aria-hidden className={cn("absolute inset-0", propsClass)}>{props.map(([x, y], i) => <Prop key={i} kind={w.props[i % w.props.length]} style={{ left: `${x}%`, top: `${y}%` }} />)}</div>
      {children}
    </div>
  );
}
