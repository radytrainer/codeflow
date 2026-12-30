import { AssignmentForm, DeadlineForm } from "@/components/teacher/forms";
import { date } from "@/components/mission/labels";
import { Badge, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/ui/action";
import { DataTable } from "@/components/ui/table";
import { classScope } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Assignments" };
export default async function Assignments() {
  const u = await teacherPage(), [rows, classes, missions] = await Promise.all([
    db.assignment.findMany({ where: { class: classScope(u) }, orderBy: { createdAt: "desc" }, include: { mission: { select: { title: true } }, class: { select: { name: true, _count: { select: { students: true } } } }, student: { select: { name: true } }, submissions: { select: { status: true, resubmissions: true, late: true } } } }),
    db.class.findMany({ where: classScope(u), orderBy: { name: "asc" }, select: { id: true, name: true, students: { select: { student: { select: { id: true, name: true } } } } } }),
    db.mission.findMany({ orderBy: [{ level: { position: "asc" } }, { position: "asc" }], select: { id: true, title: true, published: true, level: { select: { position: true, title: true } } } })]);
  return <><PageHeader title="Assignments" description="Give a mission to a class or to one student." actions={<AssignmentForm classes={classes.map((c) => ({ id: c.id, name: c.name, students: c.students.map((s) => s.student) }))} missions={missions.map((m) => ({ id: m.id, title: m.published ? m.title : `${m.title} (draft)`, group: `${m.level.position}. ${m.level.title}` }))} />} />
    <DataTable empty={classes.length ? "Nothing assigned yet" : "Create a class before you assign missions"} head={["Mission", "For", "Deadline", "Passed", "Resubmissions", "Status", ""]} right={[3, 4]} rows={rows.map((a) => ({ key: a.id, cells: [<span key="m" className="font-medium">{a.mission.title}</span>, a.student ? `${a.student.name} (${a.class.name})` : a.class.name, <span key="d" className="whitespace-nowrap">{date(a.dueAt, true) || "None"}</span>, `${a.submissions.filter((s) => s.status === "PASSED").length} of ${a.student ? 1 : a.class._count.students}`, a.submissions.reduce((s, x) => s + x.resubmissions, 0), <Badge key="s" tone={a.published ? "good" : "neutral"}>{a.published ? "Published" : "Hidden"}</Badge>,
      <span key="x" className="flex justify-end gap-1"><DeadlineForm id={a.id} dueAt={a.dueAt?.toISOString() ?? null} /><ActionButton size="sm" variant="ghost" path={`/api/teacher/assignments/${a.id}`} method="PATCH" body={{ published: !a.published }} done={a.published ? "Assignment hidden." : "Assignment published."}>{a.published ? "Hide" : "Publish"}</ActionButton><ActionButton size="sm" variant="danger" path={`/api/teacher/assignments/${a.id}`} method="DELETE" done="Assignment deleted." confirm={{ title: "Delete this assignment?", description: "Students keep their submissions for the mission.", action: "Delete assignment" }}>Delete</ActionButton></span>] }))} /></>;
}
