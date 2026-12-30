import type { ReactNode } from "react";
import { Card, Empty } from ".";
export function DataTable({ head, rows, empty, right = [] }: { head: string[]; rows: { key: string; cells: ReactNode[] }[]; empty: string; right?: number[] }) {
  if (!rows.length) return <Empty title={empty} />;
  return <Card className="overflow-x-auto p-0"><table className="w-full text-left text-sm"><thead><tr className="border-b text-xs text-muted-foreground">{head.map((h, i) => <th key={i} className={`whitespace-nowrap px-4 py-3 font-medium ${right.includes(i) ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((r) => <tr key={r.key} className="border-b last:border-0">{r.cells.map((c, i) => <td key={i} className={`px-4 py-3 align-middle ${right.includes(i) ? "text-right tabular-nums" : ""}`}>{c}</td>)}</tr>)}</tbody></table></Card>;
}
