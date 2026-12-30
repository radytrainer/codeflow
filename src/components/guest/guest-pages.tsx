"use client";

import Link from "@/components/ui/link";
import { LessonHeader } from "@/components/lesson/lesson-header";
import { type LessonPart, LessonPlayer } from "@/components/lesson/lesson-player";
import { MapHeader } from "@/components/mission/map-header";
import { MissionMap } from "@/components/mission/mission-map";
import { MissionPlayer } from "@/components/mission/mission-player";
import { missionStars } from "@/features/gamification/rules";
import type { PathLevel } from "@/features/learning/service";
import type { MissionView } from "@/features/submissions/service";
import { type GuestProgress, guestProgress, useGuest, useMounted } from "./store";
import { useTr } from "#tr";

const Loading = () => { const tr = useTr(); return <div className="h-96 animate-pulse rounded-2xl bg-muted" role="status" aria-label={tr("Loading")} />; };
function withProgress(levels: PathLevel[], g: GuestProgress): PathLevel[] {
  return levels.map((l, i) => {
    if (i > 0) return l;
    const lessons = l.lessons.map((x) => ({ ...x, done: !!g.lessons[x.id] }));
    const missions = l.missions.map((x) => { const m = g.missions[x.id]; return { ...x, done: !!m?.passed, bestScore: m?.best ?? 0, stars: missionStars({ passed: !!m?.passed, bestScore: m?.best ?? 0, withoutHints: !!m?.clean }) }; });
    const all = [...lessons, ...missions], done = all.filter((x) => x.done).length, percent = all.length ? Math.round((done / all.length) * 100) : 0;
    return { ...l, lessons, missions, done, percent };
  });
}
/** The mission map for visitors. `preview` is the short version on the home page. */
export function GuestMap({ levels, preview }: { levels: PathLevel[]; preview?: boolean }) {
  const tr = useTr();
  const mine = withProgress(levels, useGuest()), first = mine[0];
  if (!first) return null;
  return (
    <div>
      {!preview && <MapHeader levels={mine.slice(0, 1)} base="/missions" done={{ title: tr("You finished {title}.", { title: first.title }), action: { href: "/login", label: tr("Log in to continue") } }} note={<>{tr("All of level {position} is free to play.", { position: first.position })}{" "}<Link href="/login" className="font-semibold text-[#ffc83d] underline underline-offset-4">{tr("Log in")}</Link>{" "}{tr("to save your progress, earn XP and open the next levels.")}</>} />}
      <MissionMap levels={preview ? mine.slice(0, 2) : mine} name={tr("You")} threshold={0} guest preview={preview} />
    </div>
  );
}
export function GuestMissionPage({ mission, level, next }: { mission: MissionView; level: PathLevel; next: { href: string; label: string } }) {
  const tr = useTr();
  if (!useMounted()) return <Loading />;
  const g = guestProgress().missions[mission.id], work = g?.draft ?? g?.passedWork;
  const saved: MissionView = !g ? mission : { ...mission, hints: g.hints, explanation: g.explanation, solution: g.solution, work: { ...(work ?? { language: "FLOWCHART" as const, flowchart: null, source: "", answers: {} }), attempts: g.attempts, passed: g.passed, status: g.passed ? "PASSED" : "DRAFT", bestScore: g.best } };
  return <MissionPlayer key={mission.id} mission={saved} place={{ position: level.position, back: { href: "/missions", label: tr("Mission map") }, stops: withProgress([level], guestProgress())[0].missions.map((m) => ({ id: m.id, title: m.title, mode: m.mode, done: m.done, href: `/missions/${m.id}` })) }} preferred="PYTHON" next={next} guest />;
}
export function GuestLessonPage({ id, title, summary, minutes, level, content, next }: { id: string; title: string; summary: string; minutes: number; level: PathLevel; content: LessonPart[]; next: { href: string; label: string } }) {
  const tr = useTr(), g = useGuest(), mounted = useMounted(), stops = level.lessons.map((x) => ({ id: x.id, title: x.title, done: !!g.lessons[x.id], href: `/missions/lessons/${x.id}` }));
  return <><LessonHeader id={id} title={title} summary={summary} minutes={minutes} place={{ position: level.position, back: { href: "/missions", label: tr("Mission map") }, stops }} />
    {mounted ? <LessonPlayer key={id} id={id} position={level.position} content={content} done={!!g.lessons[id]} next={next} guest /> : <div className="mt-8"><Loading /></div>}</>;
}
