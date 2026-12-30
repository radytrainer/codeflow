import type { Prisma } from "@prisma/client";
import Link from "@/components/ui/link";
import { DataTable } from "@/components/ui/table";
import { date, LANGUAGE_NAMES, MODE_NAMES, StatusBadge } from "@/components/mission/labels";
export const submissionInclude = { user: { select: { id: true, name: true } }, mission: { select: { title: true, mode: true } } } satisfies Prisma.StudentSubmissionInclude;
type Row = Prisma.StudentSubmissionGetPayload<{ include: typeof submissionInclude }>;
export const SubmissionTable = ({ rows }: { rows: Row[] }) => <DataTable empty="No submissions yet" right={[4, 5]} head={["Student", "Mission", "Type", "Format", "Attempts", "Score", "Status", "Submitted"]} rows={rows.map((s) => ({ key: s.id, cells: [s.user.name, <Link key="m" href={`/teacher/submissions/${s.id}`} className="font-medium hover:text-primary">{s.mission.title}</Link>, MODE_NAMES[s.mission.mode], ["PREDICT", "ASSESSMENT"].includes(s.mission.mode) ? "Answers" : LANGUAGE_NAMES[s.language], s.attempts, `${s.score}%`, <StatusBadge key="s" status={s.status} />, <span key="d" className="whitespace-nowrap">{date(s.submittedAt, true)}</span>] }))} />;
