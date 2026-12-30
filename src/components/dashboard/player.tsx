import type { ReactNode } from "react";
import { cn } from "@/lib/utilities/cn";
import { useTr } from "#tr";
/** Round gauge. The value is written inside or beside it, so the ring itself is decoration. */
export function Ring({ percent, color = "#ffc83d", track = "var(--muted)", width = 9, className, children }: { percent: number; color?: string; track?: string; width?: number; className?: string; children?: ReactNode }) {
  const r = 50 - width / 2;
  return (
    <span className={cn("relative grid shrink-0 place-items-center", className)}>
      <svg aria-hidden viewBox="0 0 100 100" className="absolute inset-0 h-full w-full -rotate-90" fill="none" strokeWidth={width}><circle cx="50" cy="50" r={r} stroke={track} />{percent > 0 && <circle cx="50" cy="50" r={r} stroke={color} strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.min(100, percent)} 100`} className="ring-in" />}</svg>
      {children}
    </span>
  );
}
/** The first letter of the name inside the XP ring, with the player level below. */
export const Avatar = ({ name, percent, level, className, small }: { name: string; percent: number; level: number; className?: string; small?: boolean }) => { const tr = useTr(); return (
  <Ring percent={percent} width={8} className={cn("size-14 text-xl", className)}>
    <span aria-hidden className="grid size-[74%] place-items-center rounded-full bg-[#1f6b4f] font-display font-semibold text-white">{name.trim().charAt(0).toUpperCase()}</span>
    <span className={cn("absolute rounded-full bg-[#ffc83d] font-bold text-[#2b1d00]", small ? "-bottom-1 -right-1 px-1.5 text-[11px] leading-4" : "-bottom-1 px-2 text-xs leading-5")}><span className="sr-only">{tr("Player level")}{" "}</span>{level}</span>
  </Ring>
); };
