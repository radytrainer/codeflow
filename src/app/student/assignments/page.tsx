import { ArrowRight, Check, ClipboardCheck, Users } from "lucide-react";
import { JoinClass } from "@/components/dashboard/student-forms";
import { WorldScene, worldColor } from "@/components/dashboard/world-scene";
import { date, MODE_NAMES } from "@/components/mission/labels";
import { STOPS, Token } from "@/components/mission/mission-map";
import { Badge, Button, Card } from "@/components/ui";
import Link from "@/components/ui/link";
import { assignedTo } from "@/features/learning/service";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
import { cn } from "@/lib/utilities/cn";
import type { Tr } from "@/lib/i18n/core";
import { getContentTr, getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Assignments");
/** Whole calendar days from now, so a deadline tonight is "today" and not "0 days". */
const daysTo = (d: Date, now: Date) => Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
function timeLeft(due: Date | null, now: Date, tr: Tr) {
  if (!due) return { text: tr("No deadline"), tone: "neutral" as const };
  const n = daysTo(due, now);
  if (due < now) return { text: n === 0 ? tr("Was due earlier today") : tr(n === -1 ? "{n} day overdue" : "{n} days overdue", { n: -n }), tone: "danger" as const };
  return { text: n === 0 ? tr("Due today") : n === 1 ? tr("Due tomorrow") : tr("{n} days left", { n }), tone: n <= 2 ? ("warn" as const) : ("neutral" as const) };
}
export default async function Assignments() {
  const tr = await getTr(), ct = await getContentTr();
  const u = await requirePage("STUDENT"), [rows, classes] = await Promise.all([
    db.assignment.findMany({ where: assignedTo(u.id), orderBy: [{ dueAt: { sort: "asc", nulls: "last" } }, { createdAt: "desc" }], include: { class: { select: { name: true } }, mission: { select: { id: true, title: true, mode: true, level: { select: { position: true, title: true } } } }, submissions: { where: { userId: u.id } } } }),
    db.classStudent.count({ where: { studentId: u.id } })]);
  const now = new Date(), all = rows.map((a) => ({ ...a, s: a.submissions[0] })), todo = all.filter((a) => a.s?.status !== "PASSED"), done = all.filter((a) => a.s?.status === "PASSED"), percent = all.length ? Math.round((done.length / all.length) * 100) : 0;
  return <div className="space-y-8">
    <WorldScene position={todo[0]?.mission.level.position ?? 1} props={[[50, 14], [63, 46]]} propsClass="hidden xl:block" className="rounded-2xl border p-4 sm:p-6 lg:p-8"><div className="relative flex flex-wrap items-end justify-between gap-5">
      <div><h1 className="text-4xl font-bold sm:text-5xl">{tr("Assignments")}</h1><p className="mt-2">{tr("Missions your teacher has given to you or your class.")}</p></div>
      {all.length > 0 && <div className="w-full rounded-2xl bg-[#0d2a20] p-5 text-white sm:w-80"><p className="flex items-end justify-between gap-3"><span className="font-display text-2xl font-semibold leading-none">{todo.length ? tr("{n} to do", { n: todo.length }) : tr("All done")}</span><span className="text-sm text-white/75">{tr("{n} of {n2} passed", { n: done.length, n2: all.length })}</span></p><div role="progressbar" aria-label={tr("Assignments passed")} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-3 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-[#ffc83d]" style={{ width: `${percent}%` }} /></div></div>}
    </div></WorldScene>
    {!classes && <Card className="flex flex-col gap-5 rounded-2xl p-6 sm:flex-row"><span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground"><Users className="size-7" /></span><div className="flex-1"><h2 className="text-xl font-semibold">{tr("Join your class")}</h2><p className="mb-4 text-sm text-muted-foreground">{tr("Then the missions from your teacher appear here.")}</p><JoinClass /></div></Card>}
    {todo.length > 0 && <section aria-labelledby="todo"><h2 id="todo" className="mb-3 text-xl font-semibold">{tr("To do")}</h2><ul className="space-y-4">{todo.map(({ s, ...a }) => {
      const left = timeLeft(a.dueAt, now, tr), stop = STOPS[a.mission.mode] ?? STOPS.BUILD, revise = s?.status === "NEEDS_REVISION", tone = s ? "neutral" : left.tone;
      return <li key={a.id} data-assignment="todo" style={worldColor(a.mission.level.position)} className={cn("map-stop grid overflow-hidden rounded-2xl border-2 bg-card sm:grid-cols-[9rem_1fr]", tone === "danger" ? "border-danger" : tone === "warn" && "border-[#ffc83d]")}>
        <WorldScene position={a.mission.level.position} className="grid h-28 place-items-center sm:h-full"><span className="relative"><Token shape={stop.shape} icon={stop.icon} state="open" /></span></WorldScene>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4 p-4 sm:p-5">
          <div className="min-w-0 flex-1 basis-60"><h3 className="text-xl font-semibold leading-tight">{ct(a.mission.title)}</h3><p className="mt-1 text-sm text-muted-foreground">{tr("{n}, level {position}. {name}", { n: tr(MODE_NAMES[a.mission.mode]), position: a.mission.level.position, name: a.class.name })}</p>
            {s && <p className="mt-2 flex flex-wrap gap-2">{!revise && <Badge>{tr("Not passed yet")}</Badge>}{revise && <Badge tone="warn">{tr("Your teacher asks for a revision")}</Badge>}{s?.late && <Badge tone="warn">{tr("Submitted late")}</Badge>}</p>}
            {a.instructions && <p className="mt-3 max-w-[70ch] whitespace-pre-line rounded-lg bg-muted px-3 py-2 text-sm"><span className="sr-only">{tr("Instructions:")}{" "}</span>{a.instructions}</p>}</div>
          <p className="w-full sm:w-44"><span className={cn("block font-display text-lg font-semibold leading-tight", tone === "danger" ? "text-danger" : tone === "warn" && "text-warn")}>{s && a.dueAt && a.dueAt < now ? tr("Submitted") : left.text}</span>{a.dueAt && <span className="text-sm text-muted-foreground">{tr("Due {n}", { n: tr(date(a.dueAt, true)) })}</span>}</p>
          <Link href={`/student/missions/${a.mission.id}`} className="play w-full justify-center sm:w-36">{revise ? tr("Revise") : s ? tr("Try again") : tr("Start§button")}<ArrowRight aria-hidden className="size-5 shrink-0" /></Link>
        </div></li>; })}</ul></section>}
    {!all.length && classes > 0 && <Card className="flex flex-wrap items-center gap-5 rounded-2xl p-6"><span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground"><ClipboardCheck className="size-7" /></span><div className="flex-1 basis-60"><h2 className="text-xl font-semibold">{tr("No assignments")}</h2><p className="text-muted-foreground">{tr("You are free to continue on your own road.")}</p></div><Link href="/student/missions" className="play">{tr("Open the map")}<ArrowRight aria-hidden className="size-5" /></Link></Card>}
    {done.length > 0 && <section aria-labelledby="done"><h2 id="done" className="mb-3 text-xl font-semibold">{tr("Passed")}</h2><ul className="grid gap-3 xl:grid-cols-2">{done.map(({ s, ...a }) => <li key={a.id} data-assignment="done" className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-4"><span aria-hidden className="grid size-11 shrink-0 place-items-center rounded-full bg-good text-primary-foreground"><Check className="size-6" strokeWidth={3} /></span><div className="min-w-0 flex-1 basis-40"><h3 className="font-semibold leading-tight">{ct(a.mission.title)}</h3><p className="text-sm text-muted-foreground">{a.class.name}. {a.dueAt ? tr("Due {n}", { n: tr(date(a.dueAt)) }) : tr("No deadline")}</p></div>{s?.late && <Badge tone="warn">{tr("Submitted late")}</Badge>}<Button asChild variant="outline"><Link href={`/student/missions/${a.mission.id}`}>{tr("Open")}</Link></Button></li>)}</ul></section>}
  </div>;
}
