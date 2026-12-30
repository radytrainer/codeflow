import { ArrowRight, Clock, Lightbulb, Repeat } from "lucide-react";
import { BarList, ColumnChart } from "@/components/charts/bars";
import { MODES } from "@/components/dashboard/mode-art";
import { Ring } from "@/components/dashboard/player";
import { worldColor } from "@/components/dashboard/world-scene";
import { LANGUAGE_NAMES } from "@/components/mission/labels";
import { Card, PageHeader } from "@/components/ui";
import Link from "@/components/ui/link";
import { performance, studentRows, weeklyMinutes } from "@/features/analytics/service";
import { getLearningPath } from "@/features/learning/service";
import { requirePage } from "@/lib/server/session";
import { getContentTr, getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("My progress");
export default async function Progress() {
  const tr = await getTr(), ct = await getContentTr();
  const u = await requirePage("STUDENT"), w = { id: u.id }, [[me], perf, week, path] = await Promise.all([studentRows(w), performance(w), weeklyMinutes(w), getLearningPath(u.id)]);
  const open = path.flatMap((c) => c.levels).flatMap((l) => l.missions).filter((m) => m.open && !m.done), data = { BUILD: perf.flowchart, CODE: perf.coding, DEBUG: perf.debugging, PREDICT: perf.predicting };
  const skills = MODES.map((m) => ({ ...m, ...data[m.mode], next: open.find((x) => x.mode === m.mode) }));
  // The weakest skill first, then one that was never tried. Only skills that have a mission to play now.
  const tip = skills.filter((s) => s.next && (s.rate ?? -1) < 100).sort((a, b) => (a.rate ?? 101) - (b.rate ?? 101))[0], uses = perf.languages.reduce((s, l) => s + l.total, 0);
  const facts = [[Clock, tr("{minutes} min", { minutes: me.minutes }), tr("learning time")], [Repeat, me.attempts, tr(me.attempts === 1 ? "attempt" : "attempts")], [Lightbulb, me.hints, tr(me.hints === 1 ? "hint used" : "hints used")]] as const;
  return <div className="space-y-8"><PageHeader title={tr("My progress")} description={tr("See how strong each skill is and what to practise next.")} />
    <section aria-label={tr("Overview")} className="flex flex-wrap items-center gap-x-10 gap-y-6 rounded-2xl bg-[#0d2a20] p-5 text-white sm:p-7">
      <Ring percent={me.progress} track="rgb(255 255 255 / 0.15)" className="size-32"><span className="text-center"><span className="block font-display text-3xl font-semibold leading-none">{me.progress}%</span><span className="text-xs text-white/75">{tr("of the course")}</span></span></Ring>
      <ul className="flex flex-wrap gap-x-8 gap-y-4">{facts.map(([Icon, value, label]) => <li key={label} className="flex items-center gap-3"><span aria-hidden className="grid size-11 place-items-center rounded-xl bg-white/10 text-[#ffc83d]"><Icon className="size-5" /></span><span><span className="block font-display text-xl font-semibold leading-tight">{value}</span><span className="text-sm text-white/75">{label}</span></span></li>)}</ul>
      {tip?.next && <div className="w-full min-[1440px]:ml-auto min-[1440px]:w-auto min-[1440px]:max-w-sm"><p className="mb-2.5 text-sm text-white/85">{tip.rate === null ? tr("You have not tried \"{title}\" yet.", { title: tr(tip.title) }) : tr("\"{title}\" is your weakest skill, at {rate}%.", { title: tr(tip.title), rate: tip.rate })}</p><Link href={`/student/missions/${tip.next.id}`} className="play"><span>{tr("Practise: {title}", { title: tip.next.title })}</span><ArrowRight aria-hidden className="size-5 shrink-0" /></Link></div>}
    </section>
    <section aria-labelledby="skills"><h2 id="skills" className="text-xl font-semibold">{tr("Skills")}</h2><p className="mb-3 text-sm text-muted-foreground">{tr("Share of your attempts that passed.")}</p>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{skills.map((s) => <li key={s.mode}><Link href={`/student/missions?mode=${s.mode}`} className="lift flex h-full items-center gap-4 rounded-2xl border bg-card p-4"><Ring percent={s.rate ?? 0} color={s.color} className="size-20"><span className="font-display text-lg font-semibold">{s.rate === null ? "–" : `${s.rate}%`}</span></Ring><span><span className="block font-semibold leading-tight">{tr(s.title)}</span><span className="text-sm text-muted-foreground">{s.total ? tr(s.total === 1 ? "{n} attempt" : "{n} attempts", { n: s.total }) : tr("Not tried yet")}</span></span></Link></li>)}</ul></section>
    <div className="grid gap-6 xl:grid-cols-2">
      <Card><h2 className="mb-4 text-xl font-semibold">{tr("Progress by level")}</h2><ul className="space-y-3.5">{perf.levels.map((l) => <li key={l.position} style={worldColor(l.position)} className="flex items-center gap-3"><span aria-hidden className={`grid size-9 shrink-0 place-items-center rounded-lg font-display font-bold ${l.percent ? "bg-(--w) text-white" : "bg-muted text-muted-foreground"}`}>{l.position}</span><div className="min-w-0 flex-1"><p className="mb-1 flex justify-between gap-3 text-sm"><span>{ct(l.title)}</span><span className="font-semibold tabular-nums">{l.percent}%</span></p><div className="h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-(--w)" style={{ width: `${l.percent}%` }} /></div></div></li>)}</ul></Card>
      <div className="grid content-start gap-6">
        <Card><h2 className="mb-3 text-xl font-semibold">{tr("Learning time in the last 7 days")}</h2><ColumnChart data={week} unit={tr("min")} label={tr("Minutes per day")} /></Card>
        <div className="grid gap-6 md:grid-cols-2"><Card><h2 className="font-semibold">{tr("Hardest ideas for you")}</h2><p className="mb-4 text-sm text-muted-foreground">{tr("Attempts that did not pass.")}</p><BarList data={perf.concepts.filter((c) => c.failed).slice(0, 5).map((c) => ({ label: tr(c.name[0].toUpperCase() + c.name.slice(1)), value: 100 - c.rate, note: tr("{failed} of {total}", { failed: c.failed, total: c.total }) }))} empty={tr("No failed attempts.")} /></Card>
          <Card><h2 className="font-semibold">{tr("What you practise with")}</h2><p className="mb-4 text-sm text-muted-foreground">{tr("Number of attempts.")}</p><BarList data={perf.languages.map((l) => ({ label: tr(LANGUAGE_NAMES[l.name]), value: l.total }))} unit="" max={uses} empty={tr("No attempts yet.")} /></Card></div>
      </div></div></div>;
}
