import Link from "@/components/ui/link";
import { ClassForm } from "@/components/teacher/forms";
import { Empty, PageHeader } from "@/components/ui";
import { classScope } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Classes" };
export default async function Classes() {
  const u = await teacherPage(), [classes, courses] = await Promise.all([db.class.findMany({ where: classScope(u), orderBy: { name: "asc" }, include: { course: true, teacher: { select: { name: true } }, _count: { select: { students: true, assignments: true } } } }), db.course.findMany({ where: { published: true, isDefault: false }, select: { id: true, title: true } })]);
  return <><PageHeader title="Classes" description="Students join with the class code, or you add them by email." actions={<ClassForm courses={courses} />} />{classes.length ? <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{classes.map((c) => <Link key={c.id} href={`/teacher/classes/${c.id}`} className="rounded-lg border bg-card p-5 transition-colors hover:border-primary"><h2 className="text-lg font-semibold">{c.name}</h2><p className="mt-1 text-sm text-muted-foreground">{c.description || c.course?.title || "Main course"}</p><p className="mt-4 text-sm">{c._count.students} students, {c._count.assignments} assignments</p><p className="mt-1 text-sm">Code <span className="font-mono font-semibold">{c.joinCode}</span>{u.role === "ADMIN" && <span className="text-muted-foreground">, {c.teacher.name}</span>}</p></Link>)}</div> : <Empty title="No classes yet">Create a class to follow your students.</Empty>}</>;
}
