import { LevelForm } from "@/components/teacher/forms";
import { Badge, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/ui/action";
import { DataTable } from "@/components/ui/table";
import { db } from "@/lib/database/client";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Levels" };
export default async function Levels() {
  await teacherPage();
  const courses = await db.course.findMany({ orderBy: [{ isDefault: "desc" }, { title: "asc" }], include: { levels: { orderBy: { position: "asc" }, include: { _count: { select: { lessons: true, missions: true } } } } } });
  return <div className="space-y-8"><PageHeader title="Levels" description="Changes to published levels are visible to students immediately." actions={<LevelForm courses={courses} />} />{courses.map((c) => <section key={c.id}><h2 className="mb-3 text-lg font-semibold">{c.title}</h2><DataTable empty="This course has no levels yet" head={["Level", "Lessons", "Missions", "Status", ""]} right={[1, 2]} rows={c.levels.map((l) => ({ key: l.id, cells: [<span key="t" className="font-medium">{l.position}. {l.title}</span>, l._count.lessons, l._count.missions, <Badge key="s" tone={l.published ? "good" : "neutral"}>{l.published ? "Published" : "Draft"}</Badge>, <span key="a" className="flex justify-end gap-2"><LevelForm id={l.id} courses={[]} initial={l} /><ActionButton size="sm" variant="ghost" path={`/api/teacher/levels/${l.id}`} method="PATCH" body={{ published: !l.published }} done={l.published ? "Level unpublished." : "Level published."}>{l.published ? "Unpublish" : "Publish"}</ActionButton>{!l._count.lessons && !l._count.missions && <ActionButton size="sm" variant="danger" path={`/api/teacher/levels/${l.id}`} method="DELETE" done="Level deleted." confirm={{ title: `Delete ${l.title}?`, description: "This empty level is removed permanently.", action: "Delete level" }}>Delete</ActionButton>}</span>] }))} /></section>)}</div>;
}
