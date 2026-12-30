import Link from "@/components/ui/link";
import { Stat } from "@/components/charts/bars";
import { date } from "@/components/mission/labels";
import { Badge, Button, PageHeader } from "@/components/ui";
import { DataTable } from "@/components/ui/table";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
export const metadata = { title: "Content" };
export default async function Content() {
  await requirePage("ADMIN");
  const take = 20, orderBy = { updatedAt: "desc" as const }, include = { author: { select: { name: true } }, level: { select: { position: true, title: true } } };
  const [levels, lessons, missions, drafts, l, m] = await Promise.all([db.learningLevel.count(), db.lesson.count(), db.mission.count(), db.mission.count({ where: { published: false } }), db.lesson.findMany({ take, orderBy, include }), db.mission.findMany({ take, orderBy, include })]);
  const rows = [...l.map((x) => ({ ...x, type: "Lesson", href: `/teacher/lessons/${x.id}` })), ...m.map((x) => ({ ...x, type: "Mission", href: `/teacher/missions/${x.id}` }))].sort((a, b) => +b.updatedAt - +a.updatedAt).slice(0, take);
  return <><PageHeader title="Content" description="The learning content of all courses." actions={<><Button asChild variant="outline"><Link href="/teacher/levels">Levels</Link></Button><Button asChild variant="outline"><Link href="/teacher/lessons">Lessons</Link></Button><Button asChild variant="outline"><Link href="/teacher/missions">Missions</Link></Button></>} /><div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4"><Stat label="Levels" value={levels} /><Stat label="Lessons" value={lessons} /><Stat label="Missions" value={missions} /><Stat label="Mission drafts" value={drafts} /></div><h2 className="mb-3 text-lg font-semibold">Recently changed</h2><DataTable empty="No content" head={["Title", "Type", "Level", "Author", "Status", "Changed"]} rows={rows.map((x) => ({ key: x.id, cells: [<Link key="t" href={x.href} className="font-medium hover:text-primary">{x.title}</Link>, x.type, `${x.level.position}. ${x.level.title}`, x.author?.name ?? "CodeFlow", <Badge key="s" tone={x.published ? "good" : "neutral"}>{x.published ? "Published" : "Draft"}</Badge>, date(x.updatedAt)] }))} /></>;
}
