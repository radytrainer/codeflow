import { BarList, ColumnChart, Stat } from "@/components/charts/bars";
import { Card } from "@/components/ui";
import { LANGUAGE_NAMES } from "@/components/mission/labels";
import type { performance } from "@/features/analytics/service";
import { useTr } from "#tr";
const title = (s: string) => s[0].toUpperCase() + s.slice(1);
/** Shared by the student's own progress page and the teacher's analytics. */
export function PerformanceView({ data, week }: { data: Awaited<ReturnType<typeof performance>>; week: { label: string; value: number }[] }) {
  const tr = useTr();
  const uses = data.languages.reduce((s, l) => s + l.total, 0), n = (x: number) => tr(x === 1 ? "{n} attempt" : "{n} attempts", { n: x }), pct = (x: number | null) => (x === null ? tr("No data") : `${x}%`);
  return <div className="space-y-4"><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Stat label={tr("Flowchart accuracy")} value={pct(data.flowchart.rate)} note={n(data.flowchart.total)} /><Stat label={tr("Coding accuracy")} value={pct(data.coding.rate)} note={n(data.coding.total)} /><Stat label={tr("Debugging accuracy")} value={pct(data.debugging.rate)} note={n(data.debugging.total)} /><Stat label={tr("Prediction accuracy")} value={pct(data.predicting.rate)} note={n(data.predicting.total)} /></div>
    <div className="grid gap-4 lg:grid-cols-2"><Card><h2 className="mb-4 font-semibold">{tr("Progress by level")}</h2><BarList data={data.levels.map((l) => ({ label: `${l.position}. ${l.title}`, value: l.percent }))} /></Card>
      <div className="space-y-4"><Card><h2 className="mb-1 font-semibold">{tr("Concepts with the most failed attempts")}</h2><p className="mb-4 text-sm text-muted-foreground">{tr("Share of attempts that did not pass.")}</p><BarList data={data.concepts.filter((c) => c.failed).slice(0, 6).map((c) => ({ label: tr(title(c.name)), value: 100 - c.rate, note: tr("{failed} of {total}", { failed: c.failed, total: c.total }) }))} empty={tr("No failed attempts.")} /></Card>
        <Card><h2 className="mb-3 font-semibold">{tr("Learning time in the last 7 days")}</h2><ColumnChart data={week} unit={tr("min")} label={tr("Minutes per day")} /></Card><Card><h2 className="mb-4 font-semibold">{tr("Submissions by format")}</h2><BarList data={data.languages.map((l) => ({ label: tr(LANGUAGE_NAMES[l.name]), value: l.total }))} unit="" max={uses} empty={tr("No submissions yet.")} /></Card></div></div></div>;
}
