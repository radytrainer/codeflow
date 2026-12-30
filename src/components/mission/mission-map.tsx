import { BookOpen, Bug, Check, Code2, Crown, Eye, Lock, type LucideIcon, Star, Trophy, Workflow } from "lucide-react";
import Link from "@/components/ui/link";
import type { CSSProperties, ReactNode } from "react";
import type { PathLevel } from "@/features/learning/service";
import { cn } from "@/lib/utilities/cn";
import { MODE_NAMES } from "./labels";
import { type MapLayout, mapLayout } from "./map-layout";
import { Prop, WORLDS } from "./map-scenery";
import { useTr } from "#tr";

type Mission = PathLevel["missions"][number];
export type Shape = "oval" | "rect" | "slant" | "hexagon" | "diamond" | "tab";
/** Every stop is a flowchart symbol, so the map repeats the language students are learning. */
export const STOPS: Record<string, { shape: Shape; icon: LucideIcon }> = {
  BUILD: { shape: "rect", icon: Workflow }, CODE: { shape: "tab", icon: Code2 }, PREDICT: { shape: "slant", icon: Eye },
  DEBUG: { shape: "hexagon", icon: Bug }, ASSESSMENT: { shape: "diamond", icon: Trophy },
};
export const PATHS: Record<Shape, string> = {
  oval: "M22 14H50A22 22 0 0 1 50 58H22A22 22 0 0 1 22 14Z", rect: "M10 12H62V60H10Z", slant: "M18 12H68L54 60H4Z",
  hexagon: "M20 10H52L68 36L52 62H20L4 36Z", diamond: "M36 2L70 36L36 70L2 36Z", tab: "M10 12H50L62 24V60H10Z",
};

/** A game token: the face, and a darker edge below it that disappears when pressed. */
export function Token({ shape, icon: Icon, state }: { shape: Shape; icon: LucideIcon; state: "done" | "open" | "locked" }) {
  const face = state === "done" ? "var(--w)" : state === "open" ? "var(--card)" : "var(--muted)";
  const edge = state === "locked" ? "var(--border)" : "color-mix(in oklab, var(--w) 65%, black)";
  const line = state === "locked" ? "var(--border)" : "var(--w)";
  return (
    <span className="relative block size-[72px]">
      <svg viewBox="0 0 72 80" className="absolute left-0 top-0 h-20 w-[72px] overflow-visible" aria-hidden strokeLinejoin="round" strokeWidth={5}>
        <path d={PATHS[shape]} transform="translate(0 7)" fill={edge} stroke={edge} />
        <path d={PATHS[shape]} fill={face} stroke={line} className="transition-transform duration-150 group-hover:-translate-y-0.5 group-active:translate-y-1.5" />
      </svg>
      <Icon aria-hidden className={cn("absolute inset-0 m-auto size-7 transition-transform duration-150 group-hover:-translate-y-0.5 group-active:translate-y-1.5", state === "done" ? "text-white" : state === "open" ? "text-(--ink)" : "text-muted-foreground")} />
    </span>
  );
}
export const Stars = ({ n, className }: { n: number; className?: string }) => { const tr = useTr(); return (
  <span className={cn("inline-flex gap-0.5", className)} role="img" aria-label={tr("{n} of 3 stars", { n })}>{[1, 2, 3].map((i) => <Star key={i} className={cn("size-4", i <= n ? "fill-(--star) text-(--star)" : "text-muted-foreground/50")} />)}</span>
); };
const at = (a: MapLayout, b: MapLayout, i: number) => ({ "--x": `${a.points[i].x}%`, "--y": `${a.points[i].y}px`, "--mx": `${b.points[i].x}%`, "--my": `${b.points[i].y}px` }) as CSSProperties;
const Stop = ({ style, children, ...p }: { style: CSSProperties; children: ReactNode; "data-mission"?: string }) => (
  <li {...p} style={style} className="map-stop absolute left-(--mx) top-(--my) w-28 -translate-x-1/2 -translate-y-9 @3xl:left-(--x) @3xl:top-(--y) @3xl:w-36">{children}</li>
);
const plate = "relative mt-2.5 block rounded-lg bg-card px-2 py-1 text-center shadow-[0_1px_2px_rgb(0_0_0/0.08)]";

/** The road is drawn per segment: travelled parts are filled, the next one moves like a running program. */
function Road({ layout, reached, next, open, className }: { layout: MapLayout; reached: boolean[]; next: number; open: boolean; className: string }) {
  const line = (d: string, k: string, stroke: string, width: number, extra = "") => <path key={k} d={d} stroke={stroke} strokeWidth={width} vectorEffect="non-scaling-stroke" className={extra} />;
  return (
    <svg aria-hidden viewBox={`0 0 100 ${layout.height}`} preserveAspectRatio="none" fill="none" strokeLinecap="round" className={cn("absolute inset-0 h-full w-full", className)}>
      {layout.segments.map((d, i) => line(d, `a${i}`, "var(--road-edge)", 24))}
      {layout.segments.map((d, i) => line(d, `b${i}`, "var(--card)", 18))}
      {layout.segments.map((d, i) => (reached[i] ? line(d, `c${i}`, "var(--w)", 10) : i === next ? line(d, `c${i}`, "var(--w)", 4, "edge-active") : line(d, `c${i}`, open ? "color-mix(in oklab, var(--w) 45%, var(--card))" : "var(--border)", 3, "[stroke-dasharray:2_12]")))}
    </svg>
  );
}

function StopFor({ m, here, initial, style, guest }: { m: Mission; guest?: boolean; here: boolean; initial: string; style: CSSProperties }) {
  const tr = useTr();
  const { shape, icon } = STOPS[m.mode] ?? STOPS.BUILD, open = m.open, state = !open ? "locked" : m.done ? "done" : "open";
  const body = <>
    <span className="relative mx-auto block w-[72px]">
      {here && <><span aria-hidden className="map-pulse absolute inset-0 rounded-full bg-(--w)" /><span aria-hidden className="map-pin absolute -top-11 left-1/2 z-10 -ml-[18px] grid size-9 place-items-center rounded-full rounded-br-none border-2 border-card bg-foreground font-display text-sm font-semibold text-background"><span className="-rotate-45">{initial}</span></span></>}
      <Token shape={shape} icon={open ? icon : Lock} state={state} />
      {m.kind === "CHALLENGE" && open && <span className="absolute -right-2 -top-1.5 grid size-6 place-items-center rounded-full border-2 border-card bg-(--star) text-[#3b2600]"><Crown className="size-3.5" aria-label={tr("Challenge")} /></span>}
    </span>
    <span className={plate}>
      <span className="block text-balance text-[13px] font-semibold leading-tight @3xl:text-sm">{m.title}</span>
      {m.status === "NEEDS_REVISION" ? <span className="text-xs font-medium text-warn">{tr("Needs revision")}</span> : m.done ? <Stars n={m.stars} className="mt-0.5" /> : <span className="text-xs text-muted-foreground">{tr(MODE_NAMES[m.mode])}</span>}
      {m.assigned && !m.done && <span className="block text-xs font-semibold text-(--ink)">{tr("Assigned to you")}</span>}
    </span>
    {here && <span className="sr-only">{tr("Your next mission")}</span>}
  </>;
  return <Stop style={style} data-mission={state}>{open ? <Link href={`${guest ? "" : "/student"}/missions/${m.id}`} className="group block rounded-xl">{body}</Link> : guest ? <Link href="/login" className="group block rounded-xl">{body}<span className="sr-only">{tr("Log in to play")}</span></Link> : <div>{body}<span className="sr-only">{tr("Locked")}</span></div>}</Stop>;
}

function World({ level, previous, first, entry, initial, hereId, threshold, guest }: { guest?: boolean; level: PathLevel; previous?: PathLevel; first: boolean; entry: { wide: MapLayout; small: MapLayout }; initial: string; hereId?: string; threshold: number }) {
  const tr = useTr();
  const world = WORLDS[(level.position - 1) % WORLDS.length], { wide, small } = entry, open = level.unlocked;
  const lessonsDone = level.lessons.filter((l) => l.done).length, allLessons = lessonsDone === level.lessons.length;
  const stops = level.missions, reached = [!first && open, ...stops.map((m) => open && m.done), open && stops.length > 0 && stops.every((m) => m.done)];
  const next = stops.findIndex((m) => m.id === hereId) + 1 || -1;
  const stars = stops.reduce((s, m) => s + m.stars, 0);
  const gate = <><span className="mx-auto block w-[72px]"><Token shape="oval" icon={open ? BookOpen : Lock} state={!open ? "locked" : allLessons ? "done" : "open"} /></span><span className={plate}><span className="block text-[13px] font-semibold leading-tight @3xl:text-sm">{tr("Lessons")}</span><span className="text-xs text-muted-foreground">{tr("{lessonsDone} of {n} done", { lessonsDone, n: level.lessons.length })}</span></span></>;
  return (
    <section id={`world-${level.id}`} aria-labelledby={`title-${level.id}`} data-world={open ? "open" : "locked"} style={{ "--w": world.color, "--h": `${wide.height}px`, "--mh": `${small.height}px` } as CSSProperties}
      className={cn("map-world relative h-(--mh) scroll-mt-28 overflow-hidden @3xl:h-(--h) lg:scroll-mt-16", !open && "map-locked")}>
      <svg aria-hidden viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full"><path d={world.hills[0]} fill="var(--hill-1)" /><path d={world.hills[1]} fill="var(--hill-2)" /></svg>
      <div aria-hidden className="hidden @3xl:block">{wide.gaps.map((g, i) => <Prop key={i} kind={world.props[i % world.props.length]} style={{ left: `${g.x}%`, top: g.y }} />)}</div>
      <Road layout={wide} reached={reached} next={next} open={open} className="hidden @3xl:block" />
      <Road layout={small} reached={reached} next={next} open={open} className="@3xl:hidden" />
      <header className={cn("absolute top-4 w-[60%] rounded-xl bg-card/90 p-3 shadow-[0_1px_3px_rgb(0_0_0/0.1)] @3xl:top-6 @3xl:w-auto @3xl:min-w-80 @3xl:max-w-[55%] @3xl:p-4", small.startRight ? "left-3" : "right-3", wide.startRight ? "@3xl:left-6 @3xl:right-auto" : "@3xl:left-auto @3xl:right-6")}>
        <div className="flex items-center gap-3">
          <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg bg-(--w) font-display text-xl font-bold text-white @3xl:size-12 @3xl:text-2xl">{level.position}</span>
          <div className="min-w-0 flex-1"><h2 id={`title-${level.id}`} className="text-base font-semibold leading-tight @3xl:text-xl"><span className="sr-only">{tr("Level {position}:", { position: level.position })}{" "}</span>{level.title}</h2>
            <p className="mt-0.5 text-xs text-muted-foreground @3xl:text-sm">{open ? <>{tr("{percent}% complete,", { percent: level.percent })}{" "}<span className="whitespace-nowrap">{tr("{stars} of {n} stars", { stars, n: stops.length * 3 })}</span></> : guest ? tr("Log in to play this level") : previous ? tr("Finish {threshold}% of level {position} to open", { threshold, position: previous.position }) : tr("Locked")}</p></div>
          {!open && guest && <Link href="/login" className="hidden shrink-0 rounded-lg bg-[#ffc83d] px-4 py-2 text-sm font-semibold text-[#2b1d00] transition-colors hover:bg-[#ffd667] @3xl:block">{tr("Log in")}</Link>}
          {!open && !guest && <Lock aria-hidden className="hidden size-5 shrink-0 text-muted-foreground @3xl:block" />}
        </div>
        {open && <span aria-hidden className="mt-2.5 block h-2 overflow-hidden rounded-full bg-muted"><span className="block h-full rounded-full bg-(--w)" style={{ width: `${level.percent}%` }} /></span>}
      </header>
      <ol>
        <Stop style={at(wide, small, 0)}>{open && (!guest || level.lessons.length) ? <Link href={guest ? `/missions/lessons/${(level.lessons.find((x) => !x.done) ?? level.lessons[0])?.id}` : `/student/levels/${level.id}`} className="group block rounded-xl">{gate}</Link> : gate}</Stop>
        {stops.map((m, i) => <StopFor key={m.id} m={m} guest={guest} here={m.id === hereId} initial={initial} style={at(wide, small, i + 1)} />)}
      </ol>
    </section>
  );
}

/** The mission the student should play next: the first open one, starting in the current level. */
export function nextMission(levels: PathLevel[]) {
  const from = [...levels.filter((l) => l.state === "current"), ...levels].filter((l) => l.unlocked);
  for (const level of from) { const mission = level.missions.find((m) => !m.done); if (mission) return { level, mission }; }
  return null;
}

export function MissionMap({ levels, name, threshold, guest, preview }: { levels: PathLevel[]; name: string; threshold: number; guest?: boolean; preview?: boolean }) {
  const tr = useTr();
  const here = nextMission(levels), finished = levels.length > 0 && levels.every((l) => l.percent === 100);
  const layouts: { wide: MapLayout; small: MapLayout }[] = [];
  for (const l of levels) {
    const before = layouts.at(-1), n = l.missions.length + 1;
    layouts.push({ wide: mapLayout(n, 5, before?.wide.exitX), small: mapLayout(n, 3, before?.small.exitX) });
  }
  const end = layouts.at(-1);
  return (
    <div className="@container">
      {!preview && <nav aria-label={tr("Levels")} data-map-nav className={cn("sticky z-20 -mx-1 mb-3 flex gap-1.5 overflow-x-auto bg-background/95 px-1 py-2", guest ? "top-0" : "top-14 lg:top-0")}>
        {levels.map((l) => { const on = l.id === here?.level.id; return <a key={l.id} href={`#world-${l.id}`} aria-label={`${tr("Level {position}: {title}", { position: l.position, title: l.title })}${l.unlocked ? "" : `, ${tr("locked")}`}`} aria-current={on ? "location" : undefined} style={{ "--w": WORLDS[(l.position - 1) % WORLDS.length].color } as CSSProperties}
          className={cn("flex h-12 min-w-12 flex-1 items-center justify-center gap-2 rounded-xl px-2 transition-colors", on ? "bg-(--w) text-white" : l.unlocked ? "border-2 border-(--w) bg-card text-(--ink) hover:bg-muted" : "bg-[color-mix(in_oklab,var(--w)_13%,var(--card))] text-(--ink) hover:bg-[color-mix(in_oklab,var(--w)_22%,var(--card))]")}>
          <span className="font-display text-lg font-bold">{l.position}</span><span className="hidden min-w-0 text-xs font-semibold leading-tight 2xl:line-clamp-2">{l.title}</span>{!l.unlocked ? <Lock className="size-3.5 shrink-0" aria-hidden /> : l.state === "completed" && <Check className="size-4 shrink-0" strokeWidth={3} aria-hidden />}</a>; })}
      </nav>}
      <div className="overflow-hidden rounded-2xl border">
        {levels.map((l, i) => <World key={l.id} guest={guest} level={l} previous={levels[i - 1]} first={i === 0} entry={layouts[i]} initial={name.trim().charAt(0).toUpperCase()} hereId={here?.mission.id} threshold={threshold} />)}
        {end && !preview && <div className={cn("map-world relative h-48", !finished && "map-locked")} style={{ "--w": "#a16207", "--x": `${end.wide.exitX}%`, "--mx": `${end.small.exitX}%` } as CSSProperties}>
          <span aria-hidden className="absolute left-(--mx) top-0 h-20 w-6 -translate-x-1/2 border-x-[3px] border-(--road-edge) bg-card @3xl:left-(--x)" />
          <span className="absolute left-(--mx) top-12 -translate-x-1/2 @3xl:left-(--x)"><Token shape="oval" icon={Trophy} state={finished ? "done" : "locked"} /></span>
          <p className="absolute inset-x-4 bottom-5 text-center font-display text-lg font-semibold @3xl:bottom-auto @3xl:top-[4.4rem]">{finished ? tr("You finished every level") : tr("Finish every level to reach the End")}</p>
        </div>}
      </div>
    </div>
  );
}
