"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Flame, type LucideIcon } from "lucide-react";
import Link from "@/components/ui/link";
import { Tooltip } from "radix-ui";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utilities/cn";
import { useTr } from "#tr";

export type NavGroup = { title: string; items: [string, string, LucideIcon][] };
export interface Player { xp: number; level: number; percent: number; into: number; needed: number; streak: number }
const TINTS = ["#5eead4", "#7dd3fc", "#fda4af", "#fdba74", "#c4b5fd", "#86efac", "#f9a8d4"];
const spring = { type: "spring", stiffness: 420, damping: 34 } as const;

function Hint({ text, on, children }: { text: string; on: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <Tooltip.Root open={on && open} onOpenChange={setOpen}><Tooltip.Trigger asChild>{children}</Tooltip.Trigger><Tooltip.Portal><Tooltip.Content side="right" sideOffset={10} className="z-50 rounded-lg bg-[#ffc83d] px-3 py-1.5 text-sm font-semibold text-[#2b1d00] shadow-lg">{text}</Tooltip.Content></Tooltip.Portal></Tooltip.Root>;
}

/** The yellow highlight is one element that travels to the page you open. */
export function SideNav({ id, groups, active, narrow }: { id: string; groups: NavGroup[]; active?: string; narrow: boolean }) {
  const tr = useTr();
  const start = groups.map((_, i) => groups.slice(0, i).reduce((s, g) => s + g.items.length, 0));
  return (
    <Tooltip.Provider delayDuration={150}>
      <motion.nav layoutScroll aria-label={tr("Main")} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-2 [scrollbar-width:thin]">
        {groups.map((g, gi) => (
          <div key={g.title} className="mb-2">
            <p className={cn("overflow-hidden whitespace-nowrap px-2 text-xs font-medium leading-6 text-muted-foreground transition-[height,opacity] duration-300", narrow ? "h-1 opacity-0" : "h-6")}>{tr(g.title)}</p>
            {g.items.map(([href, name, Icon], i) => {
              const label = tr(name);
              const on = active === href, tint = TINTS[(start[gi] + i) % TINTS.length];
              return (
                <Hint key={href} text={label} on={narrow}>
                  <Link href={href} aria-label={label} aria-current={on ? "page" : undefined} className={cn("group relative flex h-10 items-center gap-3 rounded-xl px-2.5 text-[15px] font-medium transition-[color,scale] duration-150 active:scale-[0.97]", on ? "text-[#2b1d00]" : "text-white/80 hover:bg-white/8 hover:text-white")}>
                    {on && <motion.span layoutId={`active-${id}`} transition={spring} className="absolute inset-0 rounded-xl bg-[#ffc83d] shadow-[0_3px_0_#b47a00]" />}
                    <span className="relative grid size-8 shrink-0 place-items-center rounded-[10px] transition-[rotate,scale] duration-300 ease-[cubic-bezier(0.34,1.8,0.64,1)] group-hover:-rotate-6 group-hover:scale-110" style={on ? undefined : { color: tint, background: `color-mix(in oklab, ${tint} 16%, transparent)` }}><Icon aria-hidden className="size-5" /></span>
                    <span aria-hidden className={cn("relative min-w-0 flex-1 overflow-hidden whitespace-nowrap transition-opacity duration-200", narrow && "opacity-0")}>{label}</span>
                  </Link>
                </Hint>
              );
            })}
          </div>
        ))}
      </motion.nav>
    </Tooltip.Provider>
  );
}

const ROLE = { STUDENT: "Student", TEACHER: "Teacher", ADMIN: "Administrator" };
/** Level, XP and streak. New XP floats up from the ring. */
export function PlayerCard({ name, role, player, narrow }: { name: string; role: keyof typeof ROLE; player?: Player; narrow: boolean }) {
  const tr = useTr();
  const xp = player?.xp ?? 0, before = useRef(xp), [gain, setGain] = useState(0);
  useEffect(() => {
    const more = xp - before.current;
    before.current = xp;
    if (more <= 0) return;
    setGain(more);
    const t = setTimeout(() => setGain(0), 1800);
    return () => clearTimeout(t);
  }, [xp]);
  const card = <>
    <span className="relative grid size-13 shrink-0 place-items-center">
      <svg aria-hidden viewBox="0 0 52 52" className="absolute inset-0 -rotate-90"><circle cx="26" cy="26" r="23" fill="none" stroke="rgb(255 255 255 / 0.15)" strokeWidth="4" />{player && player.percent > 0 && <motion.circle cx="26" cy="26" r="23" fill="none" stroke="#ffc83d" strokeWidth="4" strokeLinecap="round" initial={{ pathLength: 0 }} animate={{ pathLength: player.percent / 100 }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} />}</svg>
      <span aria-hidden className="grid size-9 place-items-center rounded-full bg-[#1f6b4f] font-display text-lg font-semibold text-white">{name.trim().charAt(0).toUpperCase()}</span>
      {player && <span aria-hidden className="absolute -bottom-1 rounded-full border-2 border-[#123528] bg-[#ffc83d] px-1.5 text-[11px] font-bold leading-4 text-[#2b1d00]">{player.level}</span>}
      <AnimatePresence>{gain > 0 && <motion.span key={xp} initial={{ opacity: 0, y: 6, scale: 0.7 }} animate={{ opacity: 1, y: -22, scale: 1 }} exit={{ opacity: 0, y: -38 }} transition={spring} className="absolute whitespace-nowrap rounded-full bg-[#ffc83d] px-2 text-xs font-bold leading-5 text-[#2b1d00]">{tr("+{gain} XP", { gain })}</motion.span>}</AnimatePresence>
    </span>
    <span className={cn("min-w-0 flex-1 transition-opacity duration-200", narrow && "sr-only")}>
      <span className="block truncate font-semibold text-white">{name}</span>
      {player ? <><span className="block whitespace-nowrap text-xs text-white/75">{tr("Level {level}, {into} of {needed} XP", { level: player.level, into: player.into, needed: player.needed })}</span><span className="mt-0.5 flex items-center gap-1 whitespace-nowrap text-xs text-white/75"><Flame aria-hidden className={cn("size-3.5", player.streak > 0 && "flame fill-[#fb923c] text-[#fb923c]")} />{player.streak ? tr(player.streak === 1 ? "{n} day in a row" : "{n} days in a row", { n: player.streak }) : tr("Start a streak today")}</span></> : <span className="block text-xs text-white/75">{tr(ROLE[role])}</span>}
    </span>
  </>;
  const look = cn("mx-3 mb-2 flex shrink-0 items-center gap-3 rounded-2xl transition-colors", narrow ? "h-[68px]" : "bg-white/7 p-2.5");
  return player ? <Link href="/student/profile" className={cn(look, "hover:bg-white/12")}>{card}</Link> : <div className={look}>{card}</div>;
}
