import { Check, X } from "lucide-react";
import { Badge } from "@/components/ui";
import { useTr } from "#tr";
export function TestTable({ tests }: { tests: { name: string; inputs: string[]; expected: string; actual: string; passed: boolean; error?: string | null; hidden?: boolean }[] }) {
  const tr = useTr();
  if (!tests.length) return null;
  return <div className="overflow-x-auto"><table className="w-full min-w-[34rem] text-left text-sm"><thead><tr className="border-b text-xs text-muted-foreground">{["Test", "Input", "Expected", "Your output", "Result"].map((h) => <th key={h} className="py-2 pr-4 font-medium">{tr(h)}</th>)}</tr></thead>
    <tbody>{tests.map((t, i) => <tr key={i} className="border-b align-top last:border-0"><td className="py-2 pr-4">{tr(t.name)}</td>{t.hidden ? <td colSpan={3} className="py-2 pr-4 text-muted-foreground">{tr("Hidden test")}{t.error ? `. ${tr(t.error)}` : ""}</td> : <><td className="whitespace-pre-wrap py-2 pr-4 font-mono">{t.inputs.join("\n") || tr("none")}</td><td className="whitespace-pre-wrap py-2 pr-4 font-mono">{t.expected || tr("(nothing)")}</td><td className="whitespace-pre-wrap py-2 pr-4 font-mono">{t.actual || tr("(nothing)")}{t.error && <span className="block font-sans text-danger">{tr(t.error)}</span>}</td></>}<td className="py-2">{t.passed ? <Badge tone="good"><Check />{tr("Passed")}</Badge> : <Badge tone="danger"><X />{tr("Failed")}</Badge>}</td></tr>)}</tbody></table></div>;
}
