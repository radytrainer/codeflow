import Link from "@/components/ui/link";
import { BarList, Stat } from "@/components/charts/bars";
import { submissionInclude, SubmissionTable } from "@/components/teacher/submission-table";
import { Badge, Button, Card, Empty, PageHeader } from "@/components/ui";
import { classScope, daysAgo, studentRows, studentScope } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Teacher dashboard" };
export default async function Dashboard() {
  const u = await teacherPage(), scope = studentScope(u);
  const [rows, classes, started, recent] = await Promise.all([
    studentRows(scope, classScope(u)), db.class.findMany({ where: classScope(u), select: { id: true, name: true, students: { select: { studentId: true } } } }),
    db.studentSubmission.count({ where: { user: scope, attempts: { gt: 0 } } }), db.studentSubmission.findMany({ where: { user: scope, attempts: { gt: 0 } }, orderBy: { submittedAt: "desc" }, take: 6, include: submissionInclude }),
  ]);
  const week = daysAgo(7), active = rows.filter((r) => r.lastActive && new Date(r.lastActive) > week).length, done = rows.reduce((s, r) => s + r.missions, 0), avg = (x: typeof rows) => (x.length ? Math.round(x.reduce((s, r) => s + r.progress, 0) / x.length) : 0), support = rows.filter((r) => r.support.length);
  return <div className="space-y-6"><PageHeader title={`Hello, ${u.name.split(" ")[0]}`} description="What your students did recently, and who could use your help." />
    {!classes.length && <Empty title="Create your first class"><p>Students join with a code, or you add them by email.</p><Button asChild className="mt-4"><Link href="/teacher/classes">Go to classes</Link></Button></Empty>}
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-5"><Stat label="Students" value={rows.length} /><Stat label="Active this week" value={active} /><Stat label="Missions completed" value={done} /><Stat label="Average progress" value={`${avg(rows)}%`} /><Stat label="Completion rate" value={started ? `${Math.min(100, Math.round((done / started) * 100))}%` : "No data"} note="Passed of all attempted missions" /></div>
    <div className="grid gap-4 lg:grid-cols-2"><Card><h2 className="mb-4 text-lg font-semibold">Progress by class</h2><BarList data={classes.map((c) => { const members = rows.filter((r) => c.students.some((s) => s.studentId === r.id)); return { label: c.name, value: avg(members), note: `${members.length} ${members.length === 1 ? "student" : "students"}` }; })} empty="No classes yet." /></Card>
      <Card><h2 className="mb-4 text-lg font-semibold">Students who need support</h2>{support.length ? <ul className="space-y-2">{support.slice(0, 6).map((r) => <li key={r.id} className="flex flex-wrap items-center gap-2 text-sm"><Link href={`/teacher/students/${r.id}`} className="mr-auto font-medium hover:text-primary">{r.name}</Link>{r.support.map((s) => <Badge key={s} tone="warn">{s}</Badge>)}</li>)}</ul> : <p className="text-sm text-muted-foreground">Nobody at the moment.</p>}</Card></div>
    <section><div className="mb-3 flex justify-between"><h2 className="text-lg font-semibold">Recent submissions</h2><Link href="/teacher/submissions" className="text-sm font-medium text-primary">See all</Link></div><SubmissionTable rows={recent} /></section></div>;
}
