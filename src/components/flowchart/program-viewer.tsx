"use client";
import { useEffect, useMemo, useState } from "react";
import { DebugPanel, RunControls } from "@/components/debugger/debugger";
import { CodeEditor } from "@/components/code-editor/code-editor";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { flowchartToProgram } from "@/engine/flowchart/to-ir";
import type { Flowchart } from "@/engine/flowchart/types";
import { useProgramRun } from "@/hooks/use-program-run";
import { FlowCanvas } from "./canvas";
import { CodePanel } from "./code-panel";
import { useTr } from "#tr";
/** Read-only program. With `runnable` it can be stepped through. */
export function ProgramViewer({ chart, inputs = [], runnable = true, python, javascript }: { chart: Flowchart; inputs?: string[]; runnable?: boolean; python?: string; javascript?: string }) {
  const tr = useTr();
  const { program, issues } = useMemo(() => flowchartToProgram(chart), [chart]), run = useProgramRun(program), at = run.current, { setPrepared } = run;
  const [tab, setTab] = useState("flow"), key = inputs.join("\n");
  useEffect(() => setPrepared(key), [key, setPrepared]);
  if (!runnable) return (
    <Tabs value={tab} onValueChange={setTab} className="overflow-hidden rounded-lg border bg-card"><div className="border-b p-2"><TabsList><TabsTrigger value="flow">{tr("Flowchart")}</TabsTrigger>{python && <TabsTrigger value="python">{tr("Python")}</TabsTrigger>}{javascript && <TabsTrigger value="javascript">{tr("JavaScript")}</TabsTrigger>}</TabsList></div>
      <TabsContent value="flow" className="h-[26rem]"><FlowCanvas chart={chart} minimap={false} /></TabsContent>{python && <TabsContent value="python" className="h-[26rem]"><CodeEditor value={python} language="python" label={tr("Python program")} /></TabsContent>}{javascript && <TabsContent value="javascript" className="h-[26rem]"><CodeEditor value={javascript} language="javascript" label={tr("JavaScript program")} /></TabsContent>}</Tabs>
  );
  return (
    <div className="overflow-hidden rounded-lg border bg-card">
      <div className="flex flex-wrap items-center justify-end border-b p-2"><RunControls run={run} disabled={!program} /></div>
      <div className="grid md:grid-cols-[3fr_2fr]"><div className="h-[28rem] md:border-r"><FlowCanvas chart={chart} issues={issues} minimap={false} story={run.story} explain={run.explain} activeNode={run.focus} failed={run.status === "error"} activeEdge={at && !run.request && !["end", "error", "return"].includes(at.kind) ? { source: at.nodeId, handle: at.handle ?? "out" } : null} /></div>
        <div className="h-80 border-t md:h-[28rem] md:border-t-0"><CodePanel program={program} issues={issues} activeNode={run.focus} /></div></div>
      <div className="h-48 border-t"><DebugPanel run={run} /></div>
    </div>
  );
}
