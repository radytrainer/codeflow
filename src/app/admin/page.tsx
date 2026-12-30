import { Stat } from "@/components/charts/bars";
import { PerformanceView } from "@/components/dashboard/performance-view";
import { PageHeader } from "@/components/ui";
import { performance, weeklyMinutes } from "@/features/analytics/service";
import { dayOf } from "@/features/gamification/rules";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
export const metadata = { title: "Platform overview" };
export default async function Admin() {
  await requirePage("ADMIN");
  const all = { role: "STUDENT" as const }, since = new Date(dayOf().getTime() - 6 * 86_400_000);
  const [roles, active, classes, attempts, ai, perf, week] = await Promise.all([db.user.groupBy({ by: ["role"], _count: true }), db.learningSession.findMany({ where: { day: { gte: since } }, distinct: ["userId"], select: { userId: true } }), db.class.count(), db.submissionVersion.count(), db.aiTutorUsage.count({ where: { createdAt: { gte: since } } }), performance(all), weeklyMinutes(all)]);
  const n = (r: string) => roles.find((x) => x.role === r)?._count ?? 0;
  return <><PageHeader title="Platform overview" /><div className="mb-4 grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6"><Stat label="Students" value={n("STUDENT")} /><Stat label="Teachers" value={n("TEACHER")} /><Stat label="Active this week" value={active.length} /><Stat label="Classes" value={classes} /><Stat label="Submissions" value={attempts} /><Stat label="AI answers this week" value={ai} /></div><PerformanceView data={perf} week={week} /></>;
}
