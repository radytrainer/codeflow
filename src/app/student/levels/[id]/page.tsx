import { CheckCircle2, Circle } from "lucide-react";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { MissionList } from "@/components/mission/mission-list";
import { StopHeader } from "@/components/mission/stop-header";
import { Badge, Card, Notice, Progress } from "@/components/ui";
import { getLevelFor } from "@/features/learning/service";
import { requirePage } from "@/lib/server/session";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Level");
export default async function Level({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getTr();
  const u = await requirePage("STUDENT"), l = await getLevelFor(u.id, (await params).id).catch(() => notFound());
  return <div className="mx-auto max-w-5xl space-y-8"><StopHeader place={{ position: l.position, back: { href: "/student/missions", label: tr("Mission map") }, stops: [] }} title={`${l.position}. ${l.title}`} description={l.introduction}
      meta={<div className="flex w-full max-w-md items-center gap-4 rounded-xl bg-card px-4 py-3"><Progress value={l.percent} label={tr("Level progress")} className="flex-1" /><span className="text-sm font-medium">{tr("{percent}% complete", { percent: l.percent })}</span></div>} />
    {!l.unlocked && <Notice tone="warn">{tr("This level is locked. Make more progress in the previous level to open it.")}</Notice>}
    <div className="grid gap-4 md:grid-cols-2"><Card><h2 className="font-semibold">{tr("You will learn to")}</h2><ul className="mt-2 list-disc space-y-1 pl-5 text-sm">{l.objectives.map((o) => <li key={o}>{o}</li>)}</ul></Card><Card><h2 className="font-semibold">{tr("Topics")}</h2><div className="mt-3 flex flex-wrap gap-1.5">{l.topics.map((t) => <Badge key={t}>{t}</Badge>)}</div></Card></div>
    <section><h2 className="mb-3 text-xl font-semibold">{tr("Lessons")}</h2><ul className="divide-y overflow-hidden rounded-2xl border bg-card">{l.lessons.map((x) => { const row = <>{x.done ? <CheckCircle2 className="size-5 shrink-0 text-good" aria-label={tr("Completed")} /> : <Circle className="size-5 shrink-0 text-muted-foreground" aria-label={tr("Open")} />}<span className="flex-1"><span className="block text-sm font-medium">{x.title}</span><span className="text-sm text-muted-foreground">{x.summary}</span></span><span className="text-xs text-muted-foreground">{tr("{minutes} min", { minutes: x.minutes })}</span></>; return <li key={x.id}>{l.unlocked ? <Link href={`/student/lessons/${x.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-muted">{row}</Link> : <div className="flex items-center gap-3 px-4 py-3 opacity-65">{row}</div>}</li>; })}</ul></section>
    <section><h2 className="mb-3 text-xl font-semibold">{tr("Missions")}</h2><MissionList missions={l.missions} /></section>
    {l.state === "completed" && l.summary && <Card><h2 className="font-semibold">{tr("Summary")}</h2><p className="mt-2 text-sm leading-6">{l.summary}</p></Card>}</div>;
}
