import { ArrowRight, BookOpen, Check, Lock, Star, Workflow } from "lucide-react";
import { Prop } from "@/components/mission/map-scenery";
import { nextMission } from "@/components/mission/mission-map";
import Link from "@/components/ui/link";
import type { PathLevel } from "@/features/learning/service";
import { cn } from "@/lib/utilities/cn";
import { RoadPiece } from "./road";
import { worldColor, worldOf } from "./world-scene";
import { useTr } from "#tr";

const TEXT = { completed: "Completed", current: "You are here", available: "Open", locked: "Locked" };
const starsOf = (l: PathLevel) => l.missions.reduce((s, m) => s + m.stars, 0);
/** What to do next: the first open lesson of the current level, then its first open mission. */
export function nextStep(levels: PathLevel[]) {
  const level = levels.find((l) => l.state === "current"), lesson = level?.lessons.find((l) => !l.done);
  if (level && lesson) return { level, kind: "Lesson" as const, title: lesson.title, href: `/student/lessons/${lesson.id}` };
  const m = nextMission(levels);
  if (m) return { level: m.level, kind: "Mission" as const, title: m.mission.title, href: `/student/missions/${m.mission.id}` };
  const open = levels.find((l) => l.unlocked && l.lessons.some((x) => !x.done)), left = open?.lessons.find((x) => !x.done);
  return open && left ? { level: open, kind: "Lesson" as const, title: left.title, href: `/student/lessons/${left.id}` } : null;
}

/** All levels in one row (two on small screens): small worlds joined by a road. */
export function WorldRow({ levels }: { levels: PathLevel[] }) {
  const tr = useTr();
  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 2xl:grid-cols-8">{levels.map((l) => {
      const w = worldOf(l.position), body = <>
        <span aria-hidden className="relative block h-20 overflow-hidden">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full"><path d={w.hills[0]} fill="var(--hill-1)" /><path d={w.hills[1]} fill="var(--hill-2)" /></svg>
          <Prop kind={w.props[0]} style={{ left: "76%", top: 12 }} />
          <span className={cn("absolute left-3 top-3 grid size-10 place-items-center rounded-xl font-display text-lg font-bold", l.unlocked ? "bg-(--w) text-white" : "bg-card text-muted-foreground")}>{!l.unlocked ? <Lock className="size-4" /> : l.state === "completed" ? <Check className="size-5" strokeWidth={3} /> : l.position}</span>
        </span>
        <span className="flex flex-1 flex-col bg-card p-3">
          <span className="text-sm font-semibold leading-tight"><span className="sr-only">{tr("Level {position}:", { position: l.position })}{" "}</span>{l.title}</span>
          <span className={cn("mb-2 mt-1 text-xs", l.state === "current" ? "font-semibold text-(--ink)" : "text-muted-foreground")}>{tr(TEXT[l.state])}{l.unlocked && l.state !== "completed" && `, ${l.percent}%`}</span>
          <span aria-hidden className="mt-auto block h-1.5 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-(--w)" style={{ width: `${l.percent}%` }} /></span>
        </span></>;
      const cls = cn("map-world flex h-full flex-col overflow-hidden rounded-xl border-2", !l.unlocked && "map-locked", l.state === "current" && "border-(--w)");
      return <li key={l.id} data-level={l.position} data-state={l.state} style={worldColor(l.position)}>{l.unlocked ? <Link href={`/student/levels/${l.id}`} className={`${cls} lift`}>{body}</Link> : <div className={cls}>{body}</div>}</li>;
    })}</ol>
  );
}

/** The learning path as a road through every world, with the lessons beside each stop. */
export function LevelRoad({ levels, name, threshold }: { levels: PathLevel[]; name: string; threshold: number }) {
  const tr = useTr();
  const step = nextStep(levels);
  return (
    <ol className="overflow-hidden rounded-2xl border">{levels.map((l, i) => {
      const here = l.id === step?.level.id, open = l.unlocked, next = levels[i + 1];
      return (
        <li key={l.id} data-level={l.position} data-state={l.state} style={worldColor(l.position)} className={cn("map-world grid grid-cols-[6.5rem_1fr] sm:grid-cols-[13rem_1fr] xl:grid-cols-[26rem_1fr]", !open && "map-locked")}>
          <RoadPiece position={l.position} index={i} last={!next} icon={!open ? Lock : l.state === "completed" ? Check : BookOpen} state={!open ? "locked" : l.state === "completed" ? "done" : "open"} pin={here ? name.trim().charAt(0).toUpperCase() : undefined} reached={open} onward={!!next?.unlocked} />
          <div className="py-3 pr-3 sm:py-4 sm:pr-4"><div className={cn("map-stop h-full rounded-xl bg-card p-4 sm:p-5", here && "ring-2 ring-(--w)")}>
            <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
              <div className="min-w-0"><p className="text-sm font-semibold text-(--ink)">{tr(TEXT[l.state])}</p><h3 className="text-xl font-semibold leading-tight sm:text-2xl">{open ? <Link href={`/student/levels/${l.id}`} className="hover:underline">{l.position}. {l.title}</Link> : `${l.position}. ${l.title}`}</h3></div>
              {open && <p className="flex items-center gap-4 text-sm text-muted-foreground"><span className="flex items-center gap-1.5"><Workflow aria-hidden className="size-4" />{tr("{n} of {n2} missions", { n: l.missions.filter((m) => m.done).length, n2: l.missions.length })}</span><span className="flex items-center gap-1.5"><Star aria-hidden className="size-4 fill-(--star) text-(--star)" />{tr("{n} of {n2}", { n: starsOf(l), n2: l.missions.length * 3 })}</span></p>}
            </div>
            <p className="mt-2 max-w-[70ch] text-sm text-muted-foreground">{l.introduction}</p>
            {open ? <>
              <div className="mt-3 flex items-center gap-3"><div role="progressbar" aria-label={tr("Level {position} progress", { position: l.position })} aria-valuenow={l.percent} aria-valuemin={0} aria-valuemax={100} className="h-2.5 flex-1 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-(--w)" style={{ width: `${l.percent}%` }} /></div><span className="text-sm font-semibold tabular-nums">{l.percent}%</span></div>
              {l.lessons.length > 0 && <ul className="mt-3 flex flex-wrap gap-2" aria-label={tr("Lessons")}>{l.lessons.map((x) => <li key={x.id}><Link href={`/student/lessons/${x.id}`} className={cn("flex min-h-10 items-center gap-2 rounded-lg border-2 px-3 py-1.5 text-sm font-medium transition-colors", x.done ? "border-transparent bg-[color-mix(in_oklab,var(--w)_14%,var(--card))] text-(--ink)" : "hover:border-(--w)")}>{x.done ? <Check aria-label={tr("Done")} className="size-4" strokeWidth={3} /> : <BookOpen aria-hidden className="size-4 text-muted-foreground" />}{x.title}</Link></li>)}</ul>}
              {here && step && <Link href={step.href} className="play mt-4"><span>{step.kind === "Lesson" ? tr("Continue§button") : tr("Play")}: {step.title}</span><ArrowRight aria-hidden className="size-5 shrink-0" /></Link>}
            </> : <p className="mt-3 flex items-center gap-2 text-sm font-medium"><Lock aria-hidden className="size-4" />{i ? tr("Finish {threshold}% of level {position} to open", { threshold, position: levels[i - 1].position }) : tr("Locked")}</p>}
          </div></div>
        </li>
      );
    })}</ol>
  );
}
