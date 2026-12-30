"use client";
import { ChevronLeft, ChevronRight, MessageSquareText, Pause, Play, RotateCcw, Square } from "lucide-react";
import { useMemo } from "react";
import { type ProgramRun, SPEEDS } from "@/hooks/use-program-run";
import { display, typeName } from "@/engine/interpreters/values";
import { Badge, Button, Select, Tabs, TabsContent, TabsList, TabsTrigger, Textarea } from "@/components/ui";
import { type ConsoleLine, ConsolePanel } from "@/components/console/console-panel";
import { useTr } from "#tr";

export function RunControls({ run, disabled }: { run: ProgramRun; disabled?: boolean }) {
  const tr = useTr();
  const s = run.status, active = s === "running" || s === "waiting";
  return (
    <div className="flex items-center gap-1.5" role="group" aria-label={tr("Run controls")}>
      {s === "running" ? <Button size="sm" onClick={run.pause}><Pause />{tr("Pause")}</Button>
        : s === "paused" ? <Button size="sm" onClick={run.resume}><Play />{tr("Resume")}</Button>
          : <Button size="sm" onClick={run.run} disabled={disabled}>{s === "idle" ? <Play /> : <RotateCcw />}{s === "idle" ? tr("Run") : tr("Restart")}</Button>}
      <Button size="icon" variant="outline" aria-label={tr("Previous step")} title={tr("Previous step")} onClick={run.previous} disabled={run.cursor <= 0 || active}><ChevronLeft /></Button>
      <Button size="icon" variant="outline" aria-label={tr("Next step")} title={tr("Next step")} onClick={run.next} disabled={disabled || active || (s !== "idle" && s !== "paused")}><ChevronRight /></Button>
      <Button size="icon" variant="outline" aria-label={tr("Stop and reset")} title={tr("Stop and reset")} onClick={run.reset} disabled={s === "idle"}><Square /></Button>
      <Button size="icon" variant={run.explain ? "soft" : "outline"} aria-label={tr("Explain steps")} title={tr("Explain every step beside its block")} aria-pressed={run.explain} onClick={() => run.setExplain(!run.explain)}><MessageSquareText /></Button>
      <Select aria-label={tr("Speed")} className="h-9 w-24" value={run.speed} onChange={(e) => run.setSpeed(Number(e.target.value))}>{SPEEDS.map((x) => <option key={x.ms} value={x.ms}>{tr(x.label)}</option>)}</Select>
    </div>
  );
}
const STATUS = { idle: ["Ready", "neutral"], running: ["Running", "good"], paused: ["Paused", "warn"], waiting: ["Waiting for input", "warn"], done: ["Finished", "good"], error: ["Stopped", "danger"] } as const;
/** Console, variables, history and prepared input for the visual debugger. */
export function DebugPanel({ run }: { run: ProgramRun }) {
  const tr = useTr();
  // Text that the program or the user wrote is never translated.
  const detail = (e: ProgramRun["history"][number]) => (e.kind === "input" ? e.detail : e.output !== undefined ? tr("Output: {Message}", { Message: e.output.slice(0, 80) }) : tr(e.detail));
  const lines = useMemo(() => run.history.flatMap((e): ConsoleLine[] => (e.output !== undefined ? [{ kind: "output", text: e.output }] : e.kind === "input" ? [{ kind: "input", text: e.detail }] : e.kind === "error" ? [{ kind: "error", text: e.detail }] : [])), [run.history]);
  const vars = Object.entries(run.current?.vars ?? {}), [label, tone] = STATUS[run.status], changed = new Map((run.story?.vars ?? []).filter((v) => v.changed).map((v) => [v.name, v]));
  const consoleView = <ConsolePanel lines={lines} request={run.request ? run.request.prompt : null} onAnswer={run.answer} />;
  const variables = (
    <div className="h-full overflow-auto p-3" data-testid="variables">
      {run.current && run.current.scope !== "main" && <p className="mb-2 text-xs text-muted-foreground">{tr("Inside the function {scope}", { scope: run.current.scope })}</p>}
      {vars.length ? <table className="w-full text-left text-sm"><thead><tr className="border-b text-xs text-muted-foreground"><th className="pb-1.5 pr-3 font-medium">{tr("Variable")}</th><th className="pb-1.5 pr-3 font-medium">{tr("Type")}</th><th className="pb-1.5 font-medium">{tr("Value")}</th></tr></thead>
        <tbody className="font-mono">{vars.map(([k, v]) => <tr key={k} className={`border-b last:border-0 ${changed.has(k) ? "bg-[#ffc83d]/25 font-semibold" : ""}`}><td className="py-1.5 pl-1 pr-3">{k}</td><td className="py-1.5 pr-3 text-muted-foreground">{tr(typeName(v))}</td><td className="break-all py-1.5">{changed.get(k)?.old !== undefined && <><s className="font-normal text-muted-foreground">{changed.get(k)!.old}</s><span aria-label={tr("changed to")}> → </span></>}{display(v, true).slice(0, 300)}</td></tr>)}</tbody></table>
        : <p className="text-sm text-muted-foreground">{tr("Variables appear here while the program runs.")}</p>}
    </div>
  );
  return (
    <div className="flex h-full min-h-0 flex-col">
      <Tabs defaultValue="console" className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center justify-between gap-2 border-b px-2 py-1.5">
          <TabsList><TabsTrigger value="console">{tr("Console")}</TabsTrigger><TabsTrigger value="variables" className="xl:hidden">{tr("Variables")}</TabsTrigger><TabsTrigger value="history">{tr("History")}</TabsTrigger><TabsTrigger value="inputs">{tr("Prepared input")}</TabsTrigger></TabsList>
          <span className="flex min-w-0 items-center gap-2 pr-1 text-xs text-muted-foreground"><span className="hidden min-w-0 max-w-64 truncate sm:inline" data-testid="step-detail">{run.current && detail(run.current)}</span><Badge tone={tone} data-testid="run-status" data-status={run.status}>{tr(label)}</Badge></span>
        </div>
        <TabsContent value="console" className="min-h-0 flex-1"><div className="grid h-full xl:grid-cols-[1fr_minmax(260px,38%)]">{consoleView}<div className="hidden min-h-0 border-l xl:block">{variables}</div></div></TabsContent>
        <TabsContent value="variables" className="min-h-0 flex-1 xl:hidden">{variables}</TabsContent>
        <TabsContent value="history" className="min-h-0 flex-1 overflow-y-auto p-3"><ol className="space-y-1 font-mono text-xs" data-testid="history">{run.history.slice(-300).map((e, i, a) => <li key={i} className={i === a.length - 1 ? "font-semibold" : "text-muted-foreground"}>{run.history.length - a.length + i + 1}. {detail(e)}</li>)}</ol>{!run.history.length && <p className="text-sm text-muted-foreground">{tr("Every executed step is listed here.")}</p>}</TabsContent>
        <TabsContent value="inputs" className="min-h-0 flex-1 overflow-y-auto p-3"><label className="text-sm">{tr("Values to use automatically, one per line. The program asks you when they run out.")}<Textarea className="mt-2 font-mono" value={run.prepared} onChange={(e) => run.setPrepared(e.target.value)} /></label></TabsContent>
      </Tabs>
    </div>
  );
}
