import { Stat } from "@/components/charts/bars";
import { PerformanceView } from "@/components/dashboard/performance-view";
import { Button, PageHeader, Select } from "@/components/ui";
import { classScope, performance, studentRows, studentScope, weeklyMinutes } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Analytics" };
export default async function Analytics({ searchParams }: { searchParams: Promise<{ class?: string }> }) {
  const u = await teacherPage(), classes = await db.class.findMany({ where: classScope(u), orderBy: { name: "asc" }, select: { id: true, name: true } }), wanted = (await searchParams).class, c = classes.find((x) => x.id === wanted);
  const where = c ? { enrollments: { some: { classId: c.id } } } : studentScope(u), [rows, perf, week] = await Promise.all([studentRows(where), performance(where), weeklyMinutes(where)]), sum = (k: "attempts" | "hints" | "minutes") => rows.reduce((s, r) => s + r[k], 0);
  return <><PageHeader title="Analytics" description={c ? c.name : "All students you can see."} actions={<form className="flex gap-2"><Select name="class" aria-label="Class" defaultValue={c?.id ?? ""}><option value="">All classes</option>{classes.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select><Button type="submit" variant="outline">Show</Button></form>} /><div className="mb-4 grid grid-cols-2 gap-4 xl:grid-cols-4"><Stat label="Students" value={rows.length} /><Stat label="Attempts" value={sum("attempts")} /><Stat label="Hints used" value={sum("hints")} /><Stat label="Learning time" value={`${sum("minutes")} min`} /></div><PerformanceView data={perf} week={week} /></>;
}
