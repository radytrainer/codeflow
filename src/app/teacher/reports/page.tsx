import { StudentTable } from "@/components/teacher/student-table";
import { Button, PageHeader, Select } from "@/components/ui";
import { classScope, studentRows, studentScope } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Reports" };
export default async function Reports({ searchParams }: { searchParams: Promise<{ class?: string }> }) {
  const u = await teacherPage(), classes = await db.class.findMany({ where: classScope(u), orderBy: { name: "asc" }, select: { id: true, name: true } }), wanted = (await searchParams).class, c = classes.find((x) => x.id === wanted);
  const rows = await studentRows(c ? { enrollments: { some: { classId: c.id } } } : studentScope(u), classScope(u));
  return <><PageHeader title="Reports" description="Preview the report, then download it. The CSV file opens in Excel and other spreadsheet programs." actions={<><form className="flex gap-2"><Select name="class" aria-label="Class" defaultValue={c?.id ?? ""}><option value="">All classes</option>{classes.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select><Button type="submit" variant="outline">Preview</Button></form><Button asChild><a href={`/api/teacher/reports${c ? `?class=${c.id}` : ""}`} download>Download CSV</a></Button></>} /><StudentTable rows={rows} /></>;
}
