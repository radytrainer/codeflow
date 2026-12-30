"use client";
import { useState } from "react";
import { useTr } from "#tr";
/** Single-series charts: one hue, labelled values, tooltips and a text alternative. */
export function ColumnChart({ data, unit, label }: { data: { label: string; value: number }[]; unit: string; label: string }) {
  const tr = useTr();
  const [hover, setHover] = useState<number | null>(null), max = Math.max(1, ...data.map((d) => d.value)), peak = data.findIndex((d) => d.value === Math.max(...data.map((x) => x.value)) && d.value > 0);
  if (!data.some((d) => d.value)) return <p className="grid h-44 place-items-center text-sm text-muted-foreground">{tr("Nothing recorded in these days yet.")}</p>;
  return (
    <figure><div className="flex h-40 items-end gap-2 border-b" aria-hidden>
      {data.map((d, i) => <div key={i} className="relative flex h-full flex-1 flex-col items-center justify-end" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
        {(hover === i || (hover === null && i === peak)) && <span className="mb-1 whitespace-nowrap text-xs font-medium">{d.value} {unit}</span>}
        <span className="w-full max-w-6 rounded-t bg-(--chart)" style={{ height: `${(d.value / max) * 80}%`, minHeight: d.value ? 3 : 0, opacity: hover === null || hover === i ? 1 : 0.5 }} /></div>)}
    </div><div className="mt-1.5 flex gap-2 text-center text-xs text-muted-foreground" aria-hidden>{data.map((d, i) => <span key={i} className="flex-1">{tr(d.label)}</span>)}</div>
      <figcaption className="sr-only">{label}: {data.map((d) => `${tr(d.label)} ${d.value} ${unit}`).join(", ")}</figcaption></figure>
  );
}
export function BarList({ data, unit = "%", max = 100, empty }: { data: { label: string; value: number; note?: string }[]; unit?: string; max?: number; empty?: string }) {
  const tr = useTr();
  if (!data.length) return <p className="text-sm text-muted-foreground">{empty ?? tr("No data yet.")}</p>;
  return <ul className="space-y-3">{data.map((d) => <li key={d.label} title={`${d.label}: ${d.value}${unit}${d.note ? `, ${d.note}` : ""}`}><div className="mb-1 flex justify-between gap-3 text-sm"><span className="truncate">{d.label}</span><span className="shrink-0 tabular-nums"><strong className="font-semibold">{d.value}{unit}</strong>{d.note && <span className="text-muted-foreground"> {d.note}</span>}</span></div><div className="h-2 rounded-r bg-muted"><div className="h-full rounded-r bg-(--chart)" style={{ width: `${Math.min(100, (d.value / Math.max(1, max)) * 100)}%` }} /></div></li>)}</ul>;
}
export const Stat = ({ label, value, note }: { label: string; value: string | number; note?: string }) => <div className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 font-display text-2xl font-semibold">{value}</p>{note && <p className="mt-0.5 text-xs text-muted-foreground">{note}</p>}</div>;
