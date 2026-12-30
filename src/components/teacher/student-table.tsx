import Link from "@/components/ui/link";
import { Badge } from "@/components/ui";
import { DataTable } from "@/components/ui/table";
import { date } from "@/components/mission/labels";
import type { StudentRow } from "@/features/analytics/service";
import type { ReactNode } from "react";
export const StudentTable = ({ rows, action, empty = "No students yet" }: { rows: StudentRow[]; action?: (r: StudentRow) => ReactNode; empty?: string }) => <DataTable empty={empty} right={[2, 3, 4, 5]} head={["Student", "Class", "Progress", "Missions", "Success rate", "Time", "Last active", "Support", ...(action ? [""] : [])]} rows={rows.map((r) => ({ key: r.id, cells: [
  <Link key="n" href={`/teacher/students/${r.id}`} className="font-medium hover:text-primary">{r.name}</Link>, r.classes.join(", "), `${r.progress}%`, r.missions, r.passRate === null ? "No data" : `${r.passRate}%`, `${r.minutes} min`, <span key="d" className="whitespace-nowrap">{date(r.lastActive) || "Never"}</span>,
  <span key="s" className="flex flex-wrap gap-1">{r.support.map((s) => <Badge key={s} tone="warn">{s}</Badge>)}</span>, ...(action ? [action(r)] : [])] }))} />;
