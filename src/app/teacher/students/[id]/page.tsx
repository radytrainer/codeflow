import { notFound } from "next/navigation";
import { Stat } from "@/components/charts/bars";
import { PerformanceView } from "@/components/dashboard/performance-view";
import { submissionInclude, SubmissionTable } from "@/components/teacher/submission-table";
import { Badge, PageHeader } from "@/components/ui";
import { performance, requireStudent, studentRows, weeklyMinutes } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Student" };
export default async function Student({ params }: { params: Promise<{ id: string }> }) {
  const u = await teacherPage(), { id } = await params, s = await requireStudent(u, id).catch(() => notFound()), w = { id };
  const [[r], perf, week, subs] = await Promise.all([studentRows(w), performance(w), weeklyMinutes(w), db.studentSubmission.findMany({ where: { userId: id, attempts: { gt: 0 } }, orderBy: { submittedAt: "desc" }, take: 30, include: submissionInclude })]);
  return <div className="space-y-6"><PageHeader title={s.name} description={`${s.email}. ${s.enrollments.map((e) => e.class.name).join(", ")}`} actions={r.support.map((x) => <Badge key={x} tone="warn">{x}</Badge>)} /><div className="grid grid-cols-2 gap-4 lg:grid-cols-5"><Stat label="Progress" value={`${r.progress}%`} /><Stat label="Learning time" value={`${r.minutes} min`} /><Stat label="Attempts" value={r.attempts} /><Stat label="Hints used" value={r.hints} /><Stat label="XP" value={r.xp} /></div><PerformanceView data={perf} week={week} /><section><h2 className="mb-3 text-lg font-semibold">Submissions</h2><SubmissionTable rows={subs} /></section></div>;
}
