import { ArrowRight, BookOpen, Bug, Check, Code2, Eye, Flame, Lightbulb, type LucideIcon, Target, Workflow } from "lucide-react";
import Link from "@/components/ui/link";
import { BarList, ColumnChart, Stat } from "@/components/charts/bars";
import { Achievements } from "@/components/dashboard/achievements";
import { nextStep, WorldRow } from "@/components/dashboard/level-path";
import { WorldScene } from "@/components/dashboard/world-scene";
import { date, LANGUAGE_NAMES } from "@/components/mission/labels";
import { Card, Empty } from "@/components/ui";
import { performance, weeklyMinutes } from "@/features/analytics/service";
import { type DailyKey, playerLevel, visibleStreak } from "@/features/gamification/rules";
import { getAchievements, getDaily } from "@/features/gamification/service";
import { assignedTo, getLearningPath } from "@/features/learning/service";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
import { cn } from "@/lib/utilities/cn";
import { getContentTr, getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Dashboard");
const QUEST_ICONS: Record<DailyKey, LucideIcon> = { lesson: BookOpen, mission: Target, "no-hints": Lightbulb, debug: Bug, predict: Eye, code: Code2, flowchart: Workflow };
export default async function Dashboard() {
  const tr = await getTr(), ct = await getContentTr();
  const u = await requirePage("STUDENT");
  const [path, daily, badges, p, week, perf, due] = await Promise.all([
    getLearningPath(u.id), getDaily(u.id), getAchievements(u.id), db.studentProfile.findUnique({ where: { userId: u.id } }), weeklyMinutes({ id: u.id }), performance({ id: u.id }),
    db.assignment.findMany({ where: { ...assignedTo(u.id), submissions: { none: { userId: u.id, status: "PASSED" } } }, include: { mission: { select: { id: true, title: true } } }, orderBy: { dueAt: { sort: "asc", nulls: "last" } }, take: 3 }),
  ]);
  const levels = path[0]?.levels ?? [], step = nextStep(levels), scene = step?.level ?? levels.at(-1), xp = playerLevel(p?.xp ?? 0), streak = visibleStreak(p?.lastActiveDate ?? null, p?.streak ?? 0);
  const missions = levels.flatMap((l) => l.missions), uses = perf.languages.reduce((s, l) => s + l.total, 0), quests = daily.filter((d) => d.done).length;
  return (
    <div className="space-y-8">
      <WorldScene position={scene?.position ?? 1} props={[[58, 8], [70, 58], [94, 62]]} className="rounded-2xl border p-3 sm:p-5 lg:p-7">
        <div className="relative grid gap-4 lg:grid-cols-[minmax(0,36rem)_minmax(0,20rem)] lg:items-end lg:justify-between">
          <div className="rounded-2xl bg-card p-5 shadow-[0_1px_3px_rgb(0_0_0/0.1)] sm:p-7">
            <h1 className="text-3xl font-semibold sm:text-4xl">{tr("Welcome back, {n}", { n: u.name.split(" ")[0] })}</h1>
            {step ? <><p className="mt-5 flex items-center gap-2.5 text-sm font-medium"><span aria-hidden className="grid size-8 place-items-center rounded-lg bg-(--w) font-display text-base font-bold text-white">{step.level.position}</span>{tr("Level {position}, {title}: {percent}% complete", { position: step.level.position, title: step.level.title, percent: step.level.percent })}</p>
              <p className="mt-3 text-sm text-muted-foreground">{step.kind === "Lesson" ? tr("Next lesson") : tr("Next mission")}</p><p className="font-display text-2xl font-semibold leading-tight">{step.title}</p>
              <Link href={step.href} className="play mt-5 text-lg">{tr("Continue§button")}<ArrowRight aria-hidden className="size-5" /></Link></>
              : <p className="mt-4 font-display text-xl font-semibold">{levels.length ? tr("You have completed the whole learning path.") : tr("No learning path is published yet.")}</p>}
          </div>
          <div className="rounded-2xl bg-[#0d2a20] p-5 text-white">
            <div data-testid="xp"><div className="flex items-baseline justify-between gap-3"><span className="font-display text-xl font-semibold">{tr("Player level {level}", { level: xp.level })}</span><span className="font-semibold text-[#ffc83d]">{tr("{n} XP", { n: p?.xp ?? 0 })}</span></div><div role="progressbar" aria-label={tr("Progress to the next player level")} aria-valuenow={xp.percent} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-3 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-[#ffc83d]" style={{ width: `${xp.percent}%` }} /></div><p className="mt-1.5 text-sm text-white/75">{tr("{n} XP to level {n2}", { n: xp.needed - xp.into, n2: xp.level + 1 })}</p></div>
            <p className="mt-4 flex items-center gap-2.5 border-t border-white/15 pt-4 text-sm"><Flame aria-hidden className={cn("size-6 shrink-0", streak ? "flame fill-[#ff9d3c] text-[#ff9d3c]" : "text-white/60")} />{streak ? tr(streak === 1 ? "{n} day in a row" : "{n} days in a row", { n: streak }) : tr("Complete an activity today to start a streak")}</p>
          </div>
        </div>
      </WorldScene>

      <section aria-labelledby="quests"><div className="mb-3 flex items-baseline justify-between gap-3"><h2 id="quests" className="text-xl font-semibold">{tr("Daily missions")}</h2><p className="text-sm text-muted-foreground">{tr("{quests} of {n} done today", { quests, n: daily.length })}</p></div>
        <ul className="grid gap-3 md:grid-cols-3" data-testid="daily">{daily.map((d) => { const Icon = QUEST_ICONS[d.key]; return <li key={d.key}><Link href={d.href} className={cn("lift flex h-full items-center gap-4 rounded-xl border-2 bg-card p-4", d.done && "border-good bg-good-soft")}>
          <span className={cn("grid size-12 shrink-0 place-items-center rounded-xl", d.done ? "bg-good text-primary-foreground" : "bg-muted")}>{d.done ? <Check aria-label={tr("Done")} className="size-6" strokeWidth={3} /> : <Icon aria-hidden className="size-6" />}</span>
          <span className="min-w-0 flex-1 font-medium leading-tight">{tr(d.title)}</span><span className="shrink-0 rounded-lg bg-[#ffc83d] px-2 py-1 text-sm font-semibold text-[#2b1d00]">{tr("+{xp} XP", { xp: d.xp })}</span></Link></li>; })}</ul></section>

      <section aria-labelledby="worlds"><div className="mb-3 flex items-baseline justify-between gap-3"><h2 id="worlds" className="text-xl font-semibold">{tr("Your worlds")}</h2><Link href="/student/learn" className="text-sm font-medium text-primary">{tr("See the whole road")}</Link></div>
        {levels.length ? <WorldRow levels={levels} /> : <Empty title={tr("No levels yet")}>{tr("Your teacher has not published any content.")}</Empty>}</section>

      <div className={cn("grid gap-6", due.length > 0 && "xl:grid-cols-[2fr_1fr]")}>
        <Card><div className="mb-4 flex justify-between"><h2 className="text-xl font-semibold">{tr("My achievements")}</h2><Link href="/student/achievements" className="text-sm font-medium text-primary">{tr("See all")}</Link></div><Achievements items={badges} /></Card>
        {due.length > 0 && <Card><h2 className="mb-3 text-xl font-semibold">{tr("Assigned to you")}</h2><ul className="space-y-1 text-sm">{due.map((a) => <li key={a.id}><Link className="-mx-2 flex justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-muted" href={`/student/missions/${a.mission.id}`}><span className="font-medium">{ct(a.mission.title)}</span><span className="text-muted-foreground">{a.dueAt ? tr("Due {n}", { n: tr(date(a.dueAt)) }) : tr("No deadline")}</span></Link></li>)}</ul></Card>}
      </div>
      <section><h2 className="mb-3 text-xl font-semibold">{tr("Your learning")}</h2><div className="grid gap-4 lg:grid-cols-3">
        <Card><h3 className="mb-3 text-sm font-medium">{tr("Learning time in the last 7 days")}</h3><ColumnChart data={week} unit={tr("min")} label={tr("Minutes per day")} /></Card>
        <div className="grid content-start gap-4"><Stat label={tr("Missions completed")} value={tr("{n} of {n2}", { n: missions.filter((m) => m.done).length, n2: missions.length })} /><Stat label={tr("Lessons completed")} value={tr("{n} of {n2}", { n: levels.flatMap((l) => l.lessons).filter((l) => l.done).length, n2: levels.flatMap((l) => l.lessons).length })} /></div>
        <Card><h3 className="mb-4 text-sm font-medium">{tr("What you practise with")}</h3><BarList data={perf.languages.map((l) => ({ label: tr(LANGUAGE_NAMES[l.name]), value: l.total }))} unit="" max={uses} empty={tr("Submit a mission to see this.")} /></Card></div></section>
    </div>
  );
}
