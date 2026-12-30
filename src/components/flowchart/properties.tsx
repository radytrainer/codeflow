"use client";
import { Copy, Trash2 } from "lucide-react";
import { NODE_LABELS } from "@/engine/flowchart/types";
import type { FlowDocument } from "@/hooks/use-flow-document";
import { Button, Check, Field, Input, Notice, Select } from "@/components/ui";
import { BLOCKS } from "./block-meta";
import { useTr } from "#tr";

export function Properties({ doc, issues }: { doc: FlowDocument; issues: { nodeId?: string; message: string; severity: string }[] }) {
  const tr = useTr();
  const n = doc.chart.nodes.find((x) => x.id === doc.selected.at(-1));
  if (!n) return <p className="p-4 text-sm text-muted-foreground">{doc.chart.edges.some((e) => e.id === doc.selected.at(-1)) ? tr("Connection selected. Click a block in the toolbox to insert it here, or press Delete to remove the line.") : tr("Select a block to edit it.")}</p>;
  const set = (k: string, v: string | boolean) => doc.update(n.id, { [k]: v });
  const text = (k: string, label: string, help?: string, placeholder?: string) => (
    <Field label={tr(label)} help={help && tr(help)}><Input data-prop={k} className="font-mono" spellCheck={false} autoComplete="off" placeholder={placeholder} value={String(n.data[k] ?? "")} onChange={(e) => set(k, e.target.value)} /></Field>
  );
  const mine = issues.filter((i) => i.nodeId === n.id), op = String(n.data.op ?? "");
  return (
    <div className="space-y-4 p-4" key={n.id}>
      <div><h3 className="font-semibold">{tr(NODE_LABELS[n.type])}</h3><p className="text-sm text-muted-foreground">{tr(BLOCKS[n.type].help)}</p></div>
      {mine.map((i) => <Notice key={i.message} tone={i.severity === "error" ? "danger" : "warn"}>{tr(i.message)}</Notice>)}
      {n.type === "input" && <>{text("variable", "Variable name", "The answer is stored here")}
        <Field label={tr("Input type")}><Select data-prop="inputType" value={String(n.data.inputType)} onChange={(e) => set("inputType", e.target.value)}><option value="number">{tr("Number")}</option><option value="integer">{tr("Whole number")}</option><option value="text">{tr("Text")}</option></Select></Field>
        {text("prompt", "Question for the user", undefined, `Enter ${n.data.variable || "a value"}: `)}</>}
      {n.type === "output" && text("expression", "What to display", 'Text needs quotes. Separate values with commas: "Total:", total')}
      {n.type === "process" && <>{text("variable", "Variable name")}{text("expression", "Value or calculation", 'Examples: price * quantity, "Dara", [1, 2, 3]')}</>}
      {n.type === "decision" && text("condition", "Condition", "Examples: score >= 50, age > 12 and age < 60")}
      {n.type === "while" && text("condition", "Repeat while", "The body runs as long as this is true")}
      {n.type === "for" && <>
        <Field label={tr("Loop type")}><Select data-prop="mode" value={String(n.data.mode)} onChange={(e) => set("mode", e.target.value)}><option value="range">{tr("Count with numbers")}</option><option value="each">{tr("For each item of an array")}</option></Select></Field>
        {text("variable", "Loop variable")}
        {n.data.mode === "each" ? text("iterable", "Array") : <><div className="grid grid-cols-3 gap-2">{text("start", "Start")}{text("stop", "Stop§value")}{text("step", "Step")}</div><Check label={tr("Include the stop value")} checked={n.data.inclusive === true} onChange={(e) => set("inclusive", e.target.checked)} /></>}</>}
      {n.type === "function" && <>{text("name", "Function name")}{text("params", "Parameters", "Separate names with commas")}</>}
      {n.type === "call" && <>{text("name", "Function name")}{text("args", "Values to pass", "Separate with commas")}{text("assignTo", "Store the result in", "Leave empty when there is no result")}</>}
      {n.type === "return" && text("value", "Value to return", "Leave empty to return nothing")}
      {n.type === "array" && <>
        <Field label={tr("Operation")}><Select data-prop="op" value={op} onChange={(e) => set("op", e.target.value)}><option value="append">{tr("Add to the end")}</option><option value="insert">{tr("Insert at a position")}</option><option value="set">{tr("Change an item")}</option><option value="pop">{tr("Take an item out")}</option><option value="remove">{tr("Remove a value")}</option><option value="sort">{tr("Sort ascending")}</option><option value="reverse">{tr("Reverse")}</option></Select></Field>
        {text("array", "Array name")}
        {["insert", "set", "pop"].includes(op) && text("index", "Index", op === "pop" ? "Leave empty for the last item" : "The first item has index 0")}
        {["append", "insert", "set", "remove"].includes(op) && text("value", "Value")}
        {op === "pop" && text("assignTo", "Store the item in", "Optional")}</>}
      <div className="flex gap-2 border-t pt-4">
        {n.type !== "start" && n.type !== "end" && <Button size="sm" variant="outline" onClick={() => doc.duplicate([n.id])}><Copy />{tr("Duplicate")}</Button>}
        <Button size="sm" variant="danger" onClick={() => doc.remove([n.id])}><Trash2 />{tr("Delete")}</Button>
      </div>
    </div>
  );
}
