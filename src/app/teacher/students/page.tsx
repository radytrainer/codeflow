import { StudentTable } from "@/components/teacher/student-table";
import { Button, Input, PageHeader } from "@/components/ui";
import { classScope, studentRows, studentScope } from "@/features/analytics/service";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Students" };
export default async function Students({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const u = await teacherPage(), q = (await searchParams).q?.trim() ?? "", match = { contains: q, mode: "insensitive" as const };
  const rows = await studentRows({ AND: [studentScope(u), q ? { OR: [{ name: match }, { email: match }] } : {}] }, classScope(u));
  return <><PageHeader title="Students" description={u.role === "ADMIN" ? "All students." : "Everyone in your classes."} actions={<form className="flex gap-2"><Input name="q" defaultValue={q} aria-label="Search by name or email" placeholder="Name or email" /><Button type="submit" variant="outline">Search</Button></form>} /><StudentTable rows={rows} empty={q ? `No student matches "${q}"` : "No students yet"} /></>;
}
