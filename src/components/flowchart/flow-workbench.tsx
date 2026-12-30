"use client";
import { Copy, FileDown, FileUp, ImageDown, LayoutGrid, Maximize2, Minimize2, PanelBottom, PanelLeft, PanelRight, Redo2, ShieldCheck, Trash2, Undo2 } from "lucide-react";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { autoArrange } from "@/engine/flowchart/from-ir";
import { flowchartToProgram } from "@/engine/flowchart/to-ir";
import { emptyFlowchart, type Flowchart, flowchartSchema } from "@/engine/flowchart/types";
import { DebugPanel, RunControls } from "@/components/debugger/debugger";
import { Button, Confirm, Tabs, TabsList, TabsTrigger } from "@/components/ui";
import { useFullScreen } from "@/hooks/use-full-screen";
import { useFlowDocument } from "@/hooks/use-flow-document";
import { useConsoleForInput, useProgramRun } from "@/hooks/use-program-run";
import { download, messageOf } from "@/lib/client";
import { cn } from "@/lib/utilities/cn";
import { exportImage, FlowCanvas } from "./canvas";
import { CodePanel } from "./code-panel";
import { Properties } from "./properties";
import { Toolbox } from "./toolbox";
import { useTr } from "#tr";

const Tool = ({ label, onClick, disabled, children, pressed }: { label: string; onClick: () => void; disabled?: boolean; children: ReactNode; pressed?: boolean }) => <Button size="icon" variant="ghost" aria-label={label} title={label} onClick={onClick} disabled={disabled} aria-pressed={pressed} className={pressed ? "bg-accent" : ""}>{children}</Button>;

/** Three-panel flowchart editor with live code and a visual debugger. */
export function FlowWorkbench({ initial, onChange, actions, name = "flowchart", brief, leaveKey }: { brief?: ReactNode; leaveKey?: unknown; initial: Flowchart; onChange?: (c: Flowchart) => void; actions?: ReactNode; name?: string }) {
  const tr = useTr();
  const doc = useFlowDocument(initial, onChange), { chart } = doc;
  const [left, setLeft] = useState<boolean | null>(null), [right, setRight] = useState<boolean | null>(null), [bottom, setBottom] = useState(true), [task, setTask] = useState(true), [full, setFull] = useFullScreen(), [view, setView] = useState("flow"), [panel, setPanel] = useState("code"), [clear, setClear] = useState(false), [fit, setFit] = useState(0);
  const root = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null);
  // Positions do not influence the program, so dragging blocks keeps a running session alive.
  const logic = JSON.stringify([chart.nodes.map((n) => [n.id, n.type, n.data]), chart.edges.map((e) => [e.source, e.sourceHandle, e.target])]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const { program, issues } = useMemo(() => flowchartToProgram(chart), [logic]);
  const run = useProgramRun(program), at = run.current;
  const activeEdge = useMemo(() => (at && !run.request && at.kind !== "end" && at.kind !== "error" && at.kind !== "return" ? { source: at.nodeId, handle: at.handle ?? "out" } : null), [at, run.request]);
  useConsoleForInput(run, view, setView);
  // Full screen gives the canvas all the room. The editor panel opens over it while a block is selected.
  const rightOpen = full ? (right ?? doc.selected.length > 0) : right, consoleOpen = bottom || run.status === "waiting";
  const wide = () => window.matchMedia("(min-width: 1024px)").matches;
  const screen = (on: boolean) => { setFull(on); setRight(null); setTask(true); };
  useEffect(() => { setFull(false); }, [leaveKey, setFull]);
  useEffect(() => { const t = setTimeout(() => setFit((n) => n + 1), 350); return () => clearTimeout(t); }, [full]);
  useEffect(() => { if (doc.selected.length) setPanel("block"); }, [doc.selected]);

  const keys = useRef<(e: KeyboardEvent) => void>(() => {});
  useEffect(() => { keys.current = (e) => {
    const t = e.target as HTMLElement;
    if (t.closest("input,textarea,select,[contenteditable],.monaco-editor,[role=dialog]") || !root.current?.contains(t === document.body ? root.current : t)) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if ((k === "delete" || k === "backspace") && doc.selected.length) { e.preventDefault(); doc.remove(doc.selected); }
    else if (mod && k === "z") { e.preventDefault(); if (e.shiftKey) doc.redo(); else doc.undo(); }
    else if (mod && k === "y") { e.preventDefault(); doc.redo(); }
    else if (mod && k === "d" && doc.selected.length) { e.preventDefault(); doc.duplicate(doc.selected); }
  }; });
  useEffect(() => { const f = (e: KeyboardEvent) => keys.current(e); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, []);

  const validate = () => {
    const errors = issues.filter((i) => i.severity === "error"), warnings = issues.length - errors.length;
    if (errors.length) toast.error(tr(errors[0].message), { description: errors.length > 1 ? tr("{n} more problem(s) are marked on the canvas.", { n: errors.length - 1 }) : undefined });
    else toast.success(tr("The flowchart is valid."), { description: warnings ? tr("{warnings} warning(s) are marked on the canvas.", { warnings }) : undefined });
  };
  const importFile = async (f?: File) => {
    if (!f) return;
    try {
      const r = flowchartSchema.safeParse(JSON.parse(await f.text()));
      if (!r.success) throw new Error("This file is not a CodeFlow flowchart.");
      doc.replace(r.data); setFit((n) => n + 1); toast.success(tr("Flowchart imported."));
    } catch (e) { toast.error(e instanceof SyntaxError ? tr("This file is not valid JSON.") : messageOf(e)); }
  };
  const image = async (kind: "png" | "svg") => {
    try { download(`${name}.${kind}`, await exportImage(root.current!, chart, kind), "url"); } catch (e) { toast.error(messageOf(e)); }
  };
  const errors = issues.filter((i) => i.severity === "error").length;
  return (
    <div ref={root} data-full={full} className={cn("flex min-h-0 flex-col overflow-hidden bg-card", full ? "fixed inset-0 z-40" : "h-full rounded-lg border")}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-2 py-1.5">
        <div className="flex max-w-full items-center overflow-x-auto">
          <span className="hidden md:inline"><Tool label={tr("Show or hide blocks")} onClick={() => setLeft(!(left ?? wide()))}><PanelLeft /></Tool></span>
          <Tool label={tr("Undo")} onClick={doc.undo} disabled={!doc.canUndo}><Undo2 /></Tool><Tool label={tr("Redo")} onClick={doc.redo} disabled={!doc.canRedo}><Redo2 /></Tool>
          <Tool label={tr("Duplicate selected")} onClick={() => doc.duplicate(doc.selected)} disabled={!doc.selected.length}><Copy /></Tool>
          <Tool label={tr("Auto-arrange")} onClick={() => { doc.replace(autoArrange(chart, program)); setFit((n) => n + 1); }}><LayoutGrid /></Tool>
          <Tool label={tr("Validate flowchart")} onClick={validate}><ShieldCheck /></Tool>
          <Tool label={tr("Import JSON")} onClick={() => file.current?.click()}><FileUp /></Tool>
          <Tool label={tr("Export JSON")} onClick={() => download(`${name}.json`, JSON.stringify(chart, null, 2), "application/json")}><FileDown /></Tool>
          <Tool label={tr("Export PNG")} onClick={() => image("png")}><ImageDown /></Tool><Button size="sm" variant="ghost" className="px-2 text-xs" onClick={() => image("svg")} title={tr("Export SVG")}>{tr("SVG")}</Button>
          <Tool label={tr("Clear canvas")} onClick={() => setClear(true)}><Trash2 /></Tool>
          <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label={tr("Flowchart file")} onChange={(e) => { void importFile(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-2 md:ml-auto">{actions && <div className="flex max-w-full items-center gap-2 overflow-x-auto p-0.5 *:shrink-0">{actions}</div>}<RunControls run={run} disabled={!program} />
          <span className="hidden md:flex"><Tool label={tr("Show or hide console")} onClick={() => setBottom(!bottom)}><PanelBottom /></Tool><Tool label={tr("Show or hide code")} onClick={() => setRight(!(rightOpen ?? wide()))}><PanelRight /></Tool></span>
          <Button size="sm" variant="soft" onClick={() => screen(!full)}>{full ? <Minimize2 /> : <Maximize2 />}{full ? tr("Exit full screen") : tr("Full screen")}</Button></div>
      </div>
      <Tabs value={view} onValueChange={setView} className="border-b p-1.5 md:hidden"><TabsList className="w-full"><TabsTrigger value="blocks" className="flex-1">{tr("Blocks")}</TabsTrigger><TabsTrigger value="flow" className="flex-1">{tr("Flowchart")}</TabsTrigger><TabsTrigger value="code" className="flex-1">{tr("Code")}</TabsTrigger><TabsTrigger value="console" className="flex-1">{tr("Console")}</TabsTrigger></TabsList></Tabs>
      <div className="relative flex min-h-0 flex-1">
        <aside className={cn("w-full shrink-0 border-r bg-card md:absolute md:inset-y-0 md:left-0 md:z-20 md:w-60 lg:static", view === "blocks" ? "block" : "hidden", left === null ? "md:hidden lg:block" : left ? "md:block" : "md:hidden")} aria-label={tr("Blocks")}><Toolbox onAdd={(t) => { doc.add(t); setView("flow"); }} /></aside>
        <div className={cn("min-w-0 flex-1 flex-col md:flex", view === "flow" || view === "console" ? "flex" : "hidden")}>
          <div className={cn("relative min-h-0 flex-1 md:block", view === "flow" ? "block" : "hidden")}>
            <FlowCanvas chart={chart} doc={doc} issues={issues} story={run.story} explain={run.explain} activeNode={run.focus} activeEdge={activeEdge} failed={run.status === "error"} fitKey={fit} />
            {full && brief && <div className="absolute left-3 top-3 z-10 max-h-[60%] max-w-xs overflow-y-auto rounded-lg border bg-card p-3 text-sm shadow-md"><button type="button" className="font-semibold" aria-expanded={task} onClick={() => setTask(!task)}>{task ? tr("Hide problem") : tr("Show problem")}</button>{task && <div className="mt-2 whitespace-pre-line">{brief}</div>}</div>}
          </div>
          <div className={cn("shrink-0 border-t md:h-48", consoleOpen ? "md:block" : "md:hidden", view === "console" ? "block h-full" : "hidden")}><DebugPanel run={run} /></div>
        </div>
        <aside className={cn("w-full shrink-0 flex-col border-l bg-card md:absolute md:inset-y-0 md:right-0 md:z-20 md:w-96", !full && "lg:static", full && "md:shadow-xl", view === "code" ? "flex" : "hidden", rightOpen === null ? "md:hidden lg:flex" : rightOpen ? "md:flex" : "md:hidden")} aria-label={tr("Code and properties")}>
          <div className="border-b p-1.5"><Tabs value={panel} onValueChange={setPanel}><TabsList className="w-full"><TabsTrigger value="code" className="flex-1">{tr("Code")}{errors > 0 && <span className="ml-1.5 text-xs text-danger">{errors}</span>}</TabsTrigger><TabsTrigger value="block" className="flex-1">{tr("Block properties")}</TabsTrigger></TabsList></Tabs></div>
          <div className="min-h-0 flex-1 overflow-y-auto">{panel === "code" ? <CodePanel program={program} issues={issues} activeNode={run.focus} /> : <Properties doc={doc} issues={issues} />}</div>
        </aside>
      </div>
      <Confirm open={clear} onOpenChange={setClear} title={tr("Clear the canvas?")} description={tr("All blocks except Start and End are removed. You can undo this.")} action={tr("Clear canvas")} onConfirm={() => { doc.replace(emptyFlowchart()); setFit((n) => n + 1); }} />
    </div>
  );
}
