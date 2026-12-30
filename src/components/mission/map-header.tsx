import { ArrowRight, Star, Zap } from "lucide-react";
import type { ReactNode } from "react";
import { WorldScene } from "@/components/dashboard/world-scene";
import Link from "@/components/ui/link";
import type { PathLevel } from "@/features/learning/service";
import { MODE_NAMES } from "./labels";
import { nextMission, PATHS, type Shape, STOPS, Token } from "./mission-map";
import { useTr } from "#tr";

const KEY: [Shape, string][] = [["rect", "Build"], ["tab", "Code"], ["slant", "Predict"], ["hexagon", "Debug"], ["diamond", "Assessment"]];
const Bar = ({ percent, label }: { percent: number; label: string }) => <div role="progressbar" aria-label={label} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-3 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-[#ffc83d]" style={{ width: `${percent}%` }} /></div>;
/**
 * The top of the mission map: the world the player is in, the next stop with its symbol, the score and the key.
 * `levels` are the levels that count for the score. A visitor has no XP and gets `note` instead.
 */
export function MapHeader({ levels, base, xp, note, done, actions }: { levels: PathLevel[]; base: string; xp?: { level: number; percent: number; into: number; needed: number }; note?: ReactNode; done: { title: string; action?: { href: string; label: string } }; actions?: ReactNode }) {
  const tr = useTr();
  const next = nextMission(levels), missions = levels.flatMap((l) => l.missions), stars = missions.reduce((s, m) => s + m.stars, 0), passed = missions.filter((m) => m.done).length;
  const world = next?.level ?? levels.filter((l) => l.unlocked).at(-1) ?? levels[0], stop = next && (STOPS[next.mission.mode] ?? STOPS.BUILD), go = next ? { href: `${base}/${next.mission.id}`, label: tr("Play") } : done.action;
  return (
    <WorldScene position={world.position} props={[[50, 8], [61, 40], [76, 14]]} propsClass="hidden xl:block" className="mb-4 rounded-2xl border">
      <div className="relative p-4 sm:p-6 lg:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-4xl font-bold sm:text-5xl">{tr("Missions")}</h1><p className="mt-2 text-balance">{tr("Follow the road from Start to End. Every stop is a problem to solve.")}</p></div>{actions}</div>
        <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,38rem)_minmax(0,21rem)] lg:justify-between">
          <section aria-label={tr("Next stop")} className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl bg-card p-4 shadow-[0_1px_3px_rgb(0_0_0/0.1)] sm:p-5">
            {stop && <span className="relative"><span aria-hidden className="map-pulse absolute inset-0 rounded-full bg-(--w)" /><Token shape={stop.shape} icon={stop.icon} state="open" /></span>}
            <div className="min-w-0 flex-1 basis-44">{next ? <><p className="text-sm text-muted-foreground">{tr("Next stop in level {position}", { position: next.level.position })}</p><p className="font-display text-2xl font-semibold leading-tight">{next.mission.title}</p><p className="mt-1 text-sm font-medium text-(--ink)">{tr(MODE_NAMES[next.mission.mode])}</p></> : <p className="font-display text-2xl font-semibold leading-tight">{done.title}</p>}</div>
            {go && <Link href={go.href} className="play w-full justify-center text-lg sm:w-auto">{go.label}<ArrowRight aria-hidden className="size-5 shrink-0" /></Link>}
          </section>
          <section aria-label={tr("Your progress")} className="rounded-2xl bg-[#0d2a20] p-5 text-white">
            <div className="flex items-end justify-between gap-4"><p className="flex items-center gap-2 font-display text-3xl font-semibold leading-none"><Star aria-hidden className="size-7 fill-[#ffc83d] text-[#ffc83d]" />{stars}<span className="font-sans text-sm font-normal text-white/75">{tr("of {n} stars", { n: missions.length * 3 })}</span></p><p className="text-sm text-white/75"><span className="font-semibold text-white">{passed}</span>{" "}{tr("of {n} passed", { n: missions.length })}</p></div>
            {xp ? <><Bar percent={xp.percent} label={tr("Progress to the next player level")} /><p className="mt-2 flex justify-between gap-3 text-sm"><span className="flex items-center gap-1.5 font-semibold"><Zap aria-hidden className="size-4 text-[#ffc83d]" />{tr("Player level {level}", { level: xp.level })}</span><span className="text-white/75">{tr("{n} XP to level {n2}", { n: xp.needed - xp.into, n2: xp.level + 1 })}</span></p></>
              : <><Bar percent={missions.length ? Math.round((stars / (missions.length * 3)) * 100) : 0} label={tr("Stars collected")} /><p className="mt-3 text-sm text-white/80">{note}</p></>}
          </section>
        </div>
      </div>
      <div className="relative flex flex-wrap items-center gap-x-5 gap-y-2 border-t bg-card px-4 py-3 text-sm sm:px-6 lg:px-8">
        {KEY.map(([s, label]) => <span key={s} className="flex items-center gap-1.5"><svg aria-hidden viewBox="-3 -3 78 78" className="size-5"><path d={PATHS[s]} fill="color-mix(in oklab, var(--w) 18%, var(--card))" stroke="var(--w)" strokeWidth={6} strokeLinejoin="round" /></svg>{tr(label)}</span>)}
        <span className="flex items-center gap-1.5 text-muted-foreground lg:ml-auto"><span aria-hidden className="flex">{[1, 2, 3].map((i) => <Star key={i} className="size-4 fill-(--star) text-(--star)" />)}</span>{tr("Pass, score 100%, use no hints")}</span>
      </div>
    </WorldScene>
  );
}
