import { ArrowRight, BookOpen, CalendarCheck, Crown, Flag, Lightbulb, ListChecks, type LucideIcon, Trophy, Zap } from "lucide-react";
import { Cabinet, FillingMedal, Medal, type NextStep } from "@/components/dashboard/achievements";
import { WorldScene } from "@/components/dashboard/world-scene";
import { date } from "@/components/mission/labels";
import { Card, Empty } from "@/components/ui";
import Link from "@/components/ui/link";
import { type Stats, XP_LABELS, type XpReason } from "@/features/gamification/rules";
import { getAchievements } from "@/features/gamification/service";
import { getLearningPath, type PathLevel } from "@/features/learning/service";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
import type { Tr } from "@/lib/i18n/core";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Achievements");
const REASONS: Record<XpReason, LucideIcon> = { LESSON: BookOpen, MISSION: Flag, ALL_TESTS: ListChecks, NO_HINTS: Lightbulb, CHALLENGE: Crown, PERFECT_ASSESSMENT: Trophy, DAILY: CalendarCheck };
/** Which missions move a medal forward. This follows getStats. Missions in Code mode can be solved in either language. */
const COUNTS: Partial<Record<keyof Stats, (m: PathLevel["missions"][number]) => boolean>> = {
  buildPassed: (m) => m.mode === "BUILD", debugPassed: (m) => m.mode === "DEBUG", conditionPassed: (m) => m.concept === "conditions", loopPassed: (m) => m.concept === "loops",
  pythonPassed: (m) => m.mode === "CODE", javascriptPassed: (m) => m.mode === "CODE", challengePassed: (m) => m.kind === "CHALLENGE",
};
function nextStep(levels: PathLevel[], stat: keyof Stats, tr: Tr): NextStep | undefined {
  const all = stat === "lessons" ? levels.flatMap((l) => l.lessons.map((x) => ({ ...x, open: l.unlocked, level: l.position, href: `/student/lessons/${x.id}` })))
    : levels.flatMap((l) => l.missions.filter((m) => COUNTS[stat]?.(m)).map((x) => ({ ...x, level: l.position, href: `/student/missions/${x.id}` })));
  const left = all.filter((x) => !x.done), open = left.find((x) => x.open);
  return open ? { title: open.title, href: open.href } : left[0] && { title: tr("Continues in level {level}", { level: left[0].level }), href: null };
}
export default async function Page() {
  const tr = await getTr();
  const u = await requirePage("STUDENT");
  const [items, path, xp] = await Promise.all([getAchievements(u.id), getLearningPath(u.id), db.xpEvent.findMany({ where: { userId: u.id }, orderBy: { createdAt: "desc" }, take: 12 })]);
  const levels = path.flatMap((c) => c.levels), next = Object.fromEntries(items.map((a) => [a.id, a.earnedAt ? undefined : nextStep(levels, a.stat, tr)]));
  const earned = items.filter((a) => a.earnedAt).length, can = (id: string) => Number(!!next[id]?.href);
  // The closest medal is one the student can work on now, if there is any.
  const near = items.filter((a) => !a.earnedAt).sort((a, b) => can(b.id) - can(a.id) || b.value / b.goal - a.value / a.goal || a.goal - b.goal)[0], go = near && next[near.id];
  const days = [...new Set(xp.map((x) => date(x.createdAt)))].map((day) => ({ day, events: xp.filter((x) => date(x.createdAt) === day) }));
  return (
    <div>
      <WorldScene position={near ? items.indexOf(near) + 1 : 1} props={[[56, 10], [67, 34], [90, 8]]} propsClass="hidden xl:block" className="rounded-2xl border">
        <div className="relative p-4 sm:p-6 lg:p-8">
          <h1 className="text-4xl font-bold sm:text-5xl">{tr("Achievements")}</h1><p className="mt-2">{tr("Every lesson and mission brings you closer to a medal.")}</p>
          <section aria-label={tr("Closest medal")} className="mt-6 flex max-w-3xl flex-wrap items-center gap-x-5 gap-y-4 rounded-2xl bg-card p-4 shadow-[0_1px_3px_rgb(0_0_0/0.1)] sm:p-5">
            {near ? <><FillingMedal item={near} className="size-20 sm:size-24" />
              <div className="min-w-0 flex-1 basis-40"><p className="text-sm text-muted-foreground">{tr("Your closest medal")}</p><h2 className="text-2xl font-semibold leading-tight">{tr(near.title)}</h2><p className="mt-1">{tr("{description}.", { description: tr(near.description) })} <span className="font-semibold text-(--ink)">{tr("{n} to go.", { n: near.goal - near.value })}</span></p></div>
              {go?.href && <Link href={go.href} className="play w-full justify-center sm:w-auto"><span className="min-w-0"><span className="block text-sm font-normal">{tr("Next step")}</span><span className="block font-display text-lg leading-tight">{go.title}</span></span><ArrowRight aria-hidden className="size-5 shrink-0" /></Link>}</>
              : <><Medal icon="Trophy" earned className="shine size-20 sm:size-24" /><h2 className="text-2xl font-semibold">{tr("You earned every medal.")}</h2></>}
          </section>
        </div>
        <div className="relative flex flex-wrap items-center gap-x-4 gap-y-2 border-t bg-card px-4 py-3 sm:px-6 lg:px-8"><p className="font-semibold">{tr("{earned} of {n} medals", { earned, n: items.length })}</p><span aria-hidden className="flex flex-wrap gap-1.5">{items.map((a) => <Medal key={a.id} icon={a.icon} earned={!!a.earnedAt} className="size-8" />)}</span></div>
      </WorldScene>
      <h2 className="mb-4 mt-8 text-2xl font-semibold">{tr("All medals")}</h2>
      <Cabinet items={items} next={next} />
      <h2 className="mb-4 mt-10 text-2xl font-semibold">{tr("Latest XP")}</h2>
      {days.length ? <Card className="space-y-5 rounded-2xl sm:p-6">{days.map(({ day, events }) => <section key={day}><h3 className="mb-2 text-sm font-semibold text-muted-foreground">{tr(day)}</h3>
        <ul className="grid gap-x-8 gap-y-1 md:grid-cols-2 2xl:grid-cols-3">{events.map((x) => { const Icon = REASONS[x.reason as XpReason] ?? Zap; return <li key={x.id} className="flex items-center gap-3 py-1.5"><span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><Icon className="size-4" /></span><span className="min-w-0 flex-1 font-medium">{tr(XP_LABELS[x.reason as XpReason] ?? x.reason)}</span><span className="font-semibold tabular-nums">{tr("+{amount} XP", { amount: x.amount })}</span></li>; })}</ul></section>)}</Card>
        : <Empty title={tr("No XP yet")}>{tr("Complete a lesson to earn your first 20 XP.")}</Empty>}
    </div>
  );
}
