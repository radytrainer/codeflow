import type { SubmissionStatus } from "@prisma/client";
import Link from "@/components/ui/link";
import { STATUS_NAMES } from "@/components/mission/labels";
import { submissionInclude, SubmissionTable } from "@/components/teacher/submission-table";
import { Button, PageHeader, Select } from "@/components/ui";
import { classScope, studentScope } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Submissions" };
const SIZE = 40, STATUS = ["PASSED", "FAILED", "NEEDS_REVISION"];
export default async function Submissions({ searchParams }: { searchParams: Promise<{ class?: string; status?: string; page?: string }> }) {
  const u = await teacherPage(), q = await searchParams, page = Math.max(1, Math.min(10_000, Number.parseInt(q.page ?? "1") || 1)), status = STATUS.includes(q.status ?? "") ? (q.status as SubmissionStatus) : undefined;
  const where = { attempts: { gt: 0 }, status, user: { AND: [studentScope(u), q.class ? { enrollments: { some: { classId: q.class, class: classScope(u) } } } : {}] } };
  const [rows, total, classes] = await Promise.all([db.studentSubmission.findMany({ where, orderBy: { submittedAt: "desc" }, skip: (page - 1) * SIZE, take: SIZE, include: submissionInclude }), db.studentSubmission.count({ where }), db.class.findMany({ where: classScope(u), orderBy: { name: "asc" }, select: { id: true, name: true } })]);
  const link = (n: number) => `?${new URLSearchParams({ ...(q.class ? { class: q.class } : {}), ...(status ? { status } : {}), page: String(n) })}`;
  return <><PageHeader title="Submissions" description={`${total} ${total === 1 ? "submission" : "submissions"}.`} /><form className="mb-5 flex flex-wrap gap-2"><Select name="class" aria-label="Class" className="w-52" defaultValue={q.class ?? ""}><option value="">All classes</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select><Select name="status" aria-label="Status" className="w-44" defaultValue={status ?? ""}><option value="">Any status</option>{STATUS.map((s) => <option key={s} value={s}>{STATUS_NAMES[s]}</option>)}</Select><Button type="submit" variant="outline">Filter</Button></form><SubmissionTable rows={rows} />
    {total > SIZE && <nav aria-label="Pages" className="mt-4 flex items-center gap-3 text-sm">{page > 1 && <Button asChild size="sm" variant="outline"><Link href={link(page - 1)}>Newer</Link></Button>}<span>Page {page} of {Math.ceil(total / SIZE)}</span>{page * SIZE < total && <Button asChild size="sm" variant="outline"><Link href={link(page + 1)}>Older</Link></Button>}</nav>}</>;
}
