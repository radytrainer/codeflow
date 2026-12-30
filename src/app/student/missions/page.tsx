import { List, Map as MapIcon } from "lucide-react";
import Link from "@/components/ui/link";
import { MODE_NAMES } from "@/components/mission/labels";
import { MissionList } from "@/components/mission/mission-list";
import { MapHeader } from "@/components/mission/map-header";
import { MissionMap } from "@/components/mission/mission-map";
import { Button, Empty, PageHeader, Select } from "@/components/ui";
import { playerLevel } from "@/features/gamification/rules";
import { getLearningPath } from "@/features/learning/service";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
import { getSettings } from "@/lib/server/settings";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Missions");
type Query = { mode?: string; difficulty?: string; status?: string; view?: string };

export default async function Missions({ searchParams }: { searchParams: Promise<Query> }) {
  const tr = await getTr();
  const u = await requirePage("STUDENT"), q = await searchParams, filtered = !!(q.mode || q.difficulty || q.status), list = filtered || q.view === "list";
  const [path, settings, profile] = await Promise.all([getLearningPath(u.id), getSettings(), db.studentProfile.findUnique({ where: { userId: u.id }, select: { xp: true } })]);
  const levels = path.flatMap((c) => c.levels);
  const toggle = <Button asChild variant="outline"><Link href={list ? "/student/missions" : "/student/missions?view=list"}>{list ? <MapIcon /> : <List />}{list ? tr("Show map") : tr("Show list")}</Link></Button>;
  const header = <PageHeader title={tr("Missions")} description={tr("Solve problems by drawing, writing, predicting and debugging.")} actions={toggle} />;
  if (!levels.length) return <>{header}<Empty title={tr("No missions are published yet")} /></>;
  if (!list) return (
    <div><MapHeader levels={levels} base="/student/missions" xp={playerLevel(profile?.xp ?? 0)} actions={toggle} done={{ title: levels.every((l) => l.percent === 100) ? tr("You finished every level.") : tr("You passed every open mission. Finish the lessons to open the next level."), action: { href: "/student/learn", label: tr("Learning path") } }} />
      <div className="space-y-10">{path.filter((c) => c.levels.length).map((c) => <div key={c.id}>{path.length > 1 && <h2 className="mb-1 text-xl font-semibold">{c.title}</h2>}<MissionMap levels={c.levels} name={u.name} threshold={settings.unlockThreshold} /></div>)}</div></div>
  );
  const shown = levels.map((l) => ({ ...l, missions: l.missions.filter((m) => (!q.mode || m.mode === q.mode) && (!q.difficulty || m.difficulty === q.difficulty) && (!q.status || (q.status === "done") === m.done)) })).filter((l) => l.missions.length);
  return <div className="max-w-4xl">{header}
    <form className="mb-6 flex flex-wrap items-end gap-3"><input type="hidden" name="view" value="list" /><Select name="mode" aria-label={tr("Type")} defaultValue={q.mode ?? ""} className="w-44"><option value="">{tr("All types")}</option>{Object.entries(MODE_NAMES).map(([k, v]) => <option key={k} value={k}>{tr(v)}</option>)}</Select><Select name="difficulty" aria-label={tr("Difficulty")} defaultValue={q.difficulty ?? ""} className="w-40"><option value="">{tr("Any difficulty")}</option><option value="EASY">{tr("Easy")}</option><option value="MEDIUM">{tr("Medium")}</option><option value="HARD">{tr("Hard")}</option></Select><Select name="status" aria-label={tr("Status")} defaultValue={q.status ?? ""} className="w-36"><option value="">{tr("Any status")}</option><option value="open">{tr("Not passed")}</option><option value="done">{tr("Passed")}</option></Select><Button type="submit" variant="outline">{tr("Filter")}</Button>{filtered && <Button asChild variant="ghost"><Link href="/student/missions?view=list">{tr("Clear")}</Link></Button>}</form>
    {shown.length ? <div className="space-y-8">{shown.map((l) => <section key={l.id}><h2 className="mb-2 font-semibold">{l.position}. {l.title}{!l.unlocked && <span className="ml-2 text-sm font-normal text-muted-foreground">{tr("Locked")}</span>}</h2><MissionList missions={l.missions} /></section>)}</div> : <Empty title={tr("No missions match these filters")} />}</div>;
}
