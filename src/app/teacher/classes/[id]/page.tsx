import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { PerformanceView } from "@/components/dashboard/performance-view";
import { AddStudent, ClassForm } from "@/components/teacher/forms";
import { StudentTable } from "@/components/teacher/student-table";
import { Button, Card, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/ui/action";
import { performance, requireClass, studentRows, weeklyMinutes } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Class" };
export default async function ClassPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await teacherPage(), { id } = await params, c = await requireClass(u, id).catch(() => notFound()), where = { enrollments: { some: { classId: id } } };
  const [rows, perf, week, courses] = await Promise.all([studentRows(where, { id }), performance(where), weeklyMinutes(where), db.course.findMany({ where: { published: true, isDefault: false }, select: { id: true, title: true } })]);
  return <div className="space-y-6"><PageHeader title={c.name} description={c.description} actions={<><Button asChild variant="outline"><a href={`/api/teacher/reports?class=${id}`} download>Export CSV</a></Button><ClassForm id={id} courses={courses} initial={c} /><ActionButton variant="danger" path={`/api/teacher/classes/${id}`} method="DELETE" done="Class deleted." redirect="/teacher/classes" confirm={{ title: `Delete ${c.name}?`, description: "The class and its assignments are removed. Students keep their accounts, submissions and progress.", action: "Delete class" }}>Delete class</ActionButton></>} />
    <Card className="flex flex-wrap items-end justify-between gap-6"><div><p className="text-sm text-muted-foreground">Class code for students</p><p className="font-mono text-3xl font-semibold tracking-widest" data-testid="join-code">{c.joinCode}</p></div><AddStudent classId={id} /></Card>
    <section><div className="mb-3 flex justify-between"><h2 className="text-lg font-semibold">Students</h2><Link href="/teacher/assignments" className="text-sm font-medium text-primary">Assign a mission</Link></div><StudentTable rows={rows} action={(r) => <ActionButton size="sm" variant="ghost" path={`/api/teacher/classes/${id}/students`} method="DELETE" body={{ studentId: r.id }} done={`${r.name} was removed.`} confirm={{ title: `Remove ${r.name}?`, description: "The student leaves the class and keeps all progress.", action: "Remove student" }}>Remove</ActionButton>} /></section>
    <section><h2 className="mb-3 text-lg font-semibold">Class performance</h2><PerformanceView data={perf} week={week} /></section></div>;
}
