"use client";
import { Copy, Download, Maximize2, Minimize2, PanelRight, Play, Square, Wand2 } from "lucide-react";
import { memo, type ReactNode, startTransition, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { programToFlowchart } from "@/engine/flowchart/from-ir";
import type { Flowchart } from "@/engine/flowchart/types";
import { generateJavaScript } from "@/engine/generators/javascript";
import { generatePython } from "@/engine/generators/python";
import type { Story } from "@/engine/learning/narrate";
import type { ParseResult } from "@/engine/parsers/common";
import { type ConsoleLine, ConsolePanel } from "@/components/console/console-panel";
import { DebugPanel, RunControls } from "@/components/debugger/debugger";
import { FlowCanvas } from "@/components/flowchart/canvas";
import { Badge, Button, Select, Tabs, TabsList, TabsTrigger } from "@/components/ui";
import { parseCode } from "@/features/code-parsing/parse-client";
import { type CodeLanguage, CodeRunner } from "@/features/execution/code-runner";
import { useFullScreen } from "@/hooks/use-full-screen";
import { useConsoleForInput, useProgramRun } from "@/hooks/use-program-run";
import { download, messageOf } from "@/lib/client";
import { cn } from "@/lib/utilities/cn";
import { CodeEditor, type Problem } from "./code-editor";
import { Split } from "./split";
import { useTr } from "#tr";

type Reading = ParseResult & { source: string; language: CodeLanguage; chart: Flowchart | null; chartError: string };
/** A second Python needs memory, so small computers only start it when it is used. */
const roomy = () => ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) >= 4;
/** Drawn only when the flowchart changes, not for every letter. */
const FlowPane = memo(function FlowPane({ chart, errors, empty, current, ...active }: { chart: Flowchart | null; errors: Problem[]; empty: boolean; current: boolean; story: Story | null; explain: boolean; activeNode?: string | null; activeEdge: { source: string; handle: string } | null; failed: boolean }) {
  const tr = useTr();
  return <>
    <div className="flex min-h-10 items-center justify-between gap-2 border-b px-3 py-1.5 text-sm"><span className="font-medium">{tr("Flowchart")}</span>{empty ? null : errors.length ? <Badge tone="danger">{tr("Cannot convert")}</Badge> : current ? <Badge tone="good">{tr("Converted")}</Badge> : <Badge>{tr("Reading code")}</Badge>}</div>
    {errors.length > 0 && !empty && <ul className={cn("space-y-2 overflow-y-auto p-3 text-sm", chart && "max-h-[45%] shrink-0 border-b")} data-testid="parse-errors">{errors.map((i, n) => <li key={n}>{i.line && <strong>{tr("Line {line}:", { line: i.line })}{" "}</strong>}{tr(i.message)}</li>)}<li className="text-muted-foreground">{chart && <>{tr("The flowchart below is from before this problem.")}{" "}</>}{tr("You can still use Run code for syntax the flowchart does not support.")}</li></ul>}
    {chart && !empty ? <div className={cn("min-h-0 flex-1 transition-opacity", errors.length > 0 && "opacity-45")} data-testid="converted-flowchart"><FlowCanvas chart={chart} {...active} fitKey={chart} minimap={false} className="min-h-0" /></div>
      : (empty || !errors.length) && <p className="p-4 text-sm text-muted-foreground">{empty ? tr("Write code to see its flowchart.") : tr("Drawing the flowchart...")}</p>}
  </>;
});

/** Code editor with real execution, live conversion to a flowchart and visual debugging. */
export function CodeWorkbench({ source, language, onSource, onLanguage, actions, leaveKey }: { leaveKey?: unknown; source: string; language: CodeLanguage; onSource: (s: string) => void; onLanguage?: (l: CodeLanguage, converted?: string) => void; actions?: ReactNode }) {
  const tr = useTr();
  const [parsed, setParsed] = useState<Reading | null>(null), [good, setGood] = useState<Flowchart | null>(null), [view, setView] = useState("code"), [bottom, setBottom] = useState("code"), [flow, setFlow] = useState(true);
  const [lines, setLines] = useState<ConsoleLine[]>([]), [request, setRequest] = useState<string | null>(null), [busy, setBusy] = useState(false), [errorLine, setErrorLine] = useState<number>();
  const [full, setFull] = useFullScreen(), area = useRef<HTMLDivElement>(null);
  useEffect(() => { setFull(false); }, [leaveKey, setFull]);
  const runner = useRef<CodeRunner | null>(null), inputs = useRef<{ prompt: string; value: string; after: number }[]>([]), session = useRef(0), asked = useRef({ prompt: "", after: 0 }), typed = useRef(source);
  useEffect(() => { typed.current = source; }, [source]);

  useEffect(() => {
    let live = true;
    const t = setTimeout(async () => {
      if (!source.trim()) { setGood(null); return setParsed(null); }
      const r = await parseCode(source, language);
      if (!live) return;
      let chart: Flowchart | null = null, chartError = "";
      if (r.program) try { chart = programToFlowchart(r.program); } catch (e) { chartError = messageOf(e); }
      setParsed({ ...r, source, language, chart, chartError });
      // The last flowchart stays while a line is half written. The same flowchart is not drawn again.
      if (chart) setGood((old) => (old && JSON.stringify(old) === JSON.stringify(chart) ? old : chart));
      // Start the engine that runs the code in the background, so that the first run does not wait for it.
      if (r.program && (language === "javascript" || roomy())) { if (runner.current?.language !== language) runner.current = new CodeRunner(language); runner.current.warm(); }
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [source, language]);
  const reading = parsed?.language === language ? parsed : null, program = reading?.program ?? null;
  const run = useProgramRun(reading?.chart ? program : null), at = run.current;
  useConsoleForInput(run, view, (v) => { setView(v); if (v === "console") setBottom("visual"); });
  const sourceLines = useMemo(() => {
    const m = new Map<string, number>();
    JSON.stringify(program, (_k, v) => { if (v && typeof v === "object" && typeof v.id === "string" && typeof v.line === "number") m.set(v.id, v.line); return v; });
    return m;
  }, [program]);

  const stop = useCallback(() => { session.current++; runner.current?.stop(); setBusy(false); setRequest(null); }, []);
  useEffect(() => stop, [stop]);
  useEffect(() => { stop(); runner.current = null; setLines([]); }, [language, stop]);
  const execute = async () => {
    const id = ++session.current;
    if (runner.current?.language !== language) runner.current = new CodeRunner(language);
    setBusy(true); setRequest(null); setErrorLine(undefined);
    if (!inputs.current.length) setLines([{ kind: "info", text: language === "python" && !runner.current.started ? tr("Starting Python...") : tr("Running...") }]);
    try {
      const given = inputs.current, r = await runner.current.run(typed.current, given.map((x) => x.value));
      if (id !== session.current) return;
      // Answers are shown where they were given, like in a terminal.
      const out: ConsoleLine[] = [], answer = (n: number) => given.filter((x) => x.after === n).forEach((x) => out.push({ kind: "input", text: x.prompt + x.value }));
      r.output.forEach((text, i) => { answer(i); out.push({ kind: "output", text }); });
      given.filter((x) => x.after >= r.output.length).forEach((x) => out.push({ kind: "input", text: x.prompt + x.value }));
      if (r.type === "error") { out.push({ kind: "error", text: `${tr(r.message ?? "")}${r.line ? ` (${tr("line {line}", { line: r.line })})` : ""}` }); setErrorLine(r.line); }
      if (r.type === "done") out.push({ kind: "info", text: tr("Program finished") });
      asked.current = { prompt: r.prompt ?? "", after: r.output.length };
      setLines(out); setRequest(r.type === "input" ? r.prompt || tr("Input") : null);
    } catch (e) { if (id === session.current) setLines([{ kind: "error", text: messageOf(e) }]); }
    finally { if (id === session.current) setBusy(false); }
  };
  const start = () => { if (!typed.current.trim() || busy) return; inputs.current = []; setBottom("code"); setView("console"); void execute(); };
  // Drawing the page may be interrupted by the next key, so typing always comes first.
  const edit = (text: string) => { typed.current = text; startTransition(() => { setErrorLine(undefined); onSource(text); }); };
  const switchTo = (l: CodeLanguage) => {
    let converted: string | undefined;
    if (program && reading?.source === source) try { converted = (l === "python" ? generatePython(program) : generateJavaScript(program)).code; } catch { /* the code stays as it is */ }
    onLanguage?.(l, converted);
  };
  const format = () => {
    if (!program) return toast.error(tr("Fix the marked problems first."));
    const code = (language === "python" ? generatePython(program) : generateJavaScript(program)).code;
    if (/#|\/\/ |\/\*/.test(source)) return toast.error(tr("Formatting would remove your comments, so nothing was changed."));
    edit(code); toast.success(tr("Code formatted."));
  };
  const problems = useMemo(() => [...(reading?.issues ?? []), ...(reading?.chartError ? [{ severity: "error" as const, message: reading.chartError }] : []), ...(errorLine ? [{ severity: "error" as const, message: "The program stopped here", line: errorLine }] : [])], [reading, errorLine]);
  const errors = useMemo(() => problems.filter((i) => i.severity === "error" && i.message !== "The program stopped here"), [problems]);
  const edge = useMemo(() => (at && !run.request && !["end", "error", "return"].includes(at.kind) ? { source: at.nodeId, handle: at.handle ?? "out" } : null), [at, run.request]);
  return (
    <div className={cn("flex min-h-0 flex-col overflow-hidden bg-card", full ? "fixed inset-0 z-40" : "h-full rounded-lg border")}>
      <div className="flex flex-wrap items-center gap-2 border-b px-2 py-1.5">
        <Select aria-label={tr("Programming language")} className="h-9 w-36" value={language} disabled={!onLanguage} onChange={(e) => switchTo(e.target.value as CodeLanguage)}><option value="python">{tr("Python")}</option><option value="javascript">{tr("JavaScript")}</option></Select>
        <Button size="icon" variant="ghost" aria-label={tr("Format code")} title={tr("Format code")} onClick={format}><Wand2 /></Button>
        <Button size="icon" variant="ghost" aria-label={tr("Copy code")} title={tr("Copy code")} onClick={async () => { await navigator.clipboard.writeText(source); toast.success(tr("Code copied.")); }}><Copy /></Button>
        <Button size="icon" variant="ghost" aria-label={tr("Download code")} title={tr("Download code")} onClick={() => download(language === "python" ? "program.py" : "program.js", source)}><Download /></Button>
        <div className="ml-auto flex flex-wrap items-center gap-2">{actions}{busy ? <Button size="sm" variant="outline" onClick={() => { stop(); setLines((l) => [...l, { kind: "info", text: tr("Stopped") }]); }}><Square />{tr("Stop")}</Button> : <Button size="sm" onClick={start} disabled={!source.trim()} title={tr("Run code (Ctrl + Enter)")}><Play />{tr("Run code")}</Button>}<Button size="icon" variant="ghost" className="hidden md:inline-flex" aria-label={tr("Show or hide flowchart")} title={tr("Show or hide flowchart")} aria-pressed={flow} onClick={() => setFlow(!flow)}><PanelRight /></Button><Button size="sm" variant="soft" onClick={() => setFull(!full)}>{full ? <Minimize2 /> : <Maximize2 />}{full ? tr("Exit full screen") : tr("Full screen")}</Button></div>
      </div>
      <Tabs value={view} onValueChange={setView} className="border-b p-1.5 md:hidden"><TabsList className="w-full"><TabsTrigger value="code" className="flex-1">{tr("Code")}</TabsTrigger><TabsTrigger value="flow" className="flex-1">{tr("Flowchart")}</TabsTrigger><TabsTrigger value="console" className="flex-1">{tr("Console")}</TabsTrigger></TabsList></Tabs>
      <div ref={area} className={cn("grid min-h-0 flex-1 md:grid-rows-[minmax(0,1fr)_var(--console,30%)]", flow ? "md:grid-cols-[var(--code,55%)_minmax(0,1fr)]" : "md:grid-cols-1")}>
        <div className={cn("min-h-0 min-w-0 md:block", view === "code" ? "block" : "hidden")} data-testid="source-editor"><CodeEditor value={source} language={language} onChange={edit} onRun={start} problems={problems} activeLine={run.focus ? sourceLines.get(run.focus) : null} label={tr("Your code")} status /></div>
        <div className={cn("relative min-h-0 min-w-0 flex-col border-l", flow && "md:flex", view === "flow" ? "flex" : "hidden", !flow && "md:hidden")}><Split area={area} name={tr("code")} label={tr("Width of the code")} initial={55} min={25} max={80} vertical />
          <div className="overflow-x-auto border-b p-1.5 md:hidden"><RunControls run={run} disabled={!reading?.chart} /></div>
          <FlowPane chart={good} errors={errors} empty={!source.trim()} current={!!reading?.chart && reading.source === source} story={run.story} explain={run.explain} activeNode={run.focus} activeEdge={edge} failed={run.status === "error"} /></div>
        <div className={cn("relative min-h-0 min-w-0 flex-col border-t md:flex", flow && "md:col-span-2", view === "console" ? "flex" : "hidden")}><Split area={area} name={tr("console")} label={tr("Height of the console")} initial={30} min={15} max={70} />
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-2 py-1"><Tabs value={bottom} onValueChange={setBottom}><TabsList><TabsTrigger value="code">{tr("Code console")}</TabsTrigger><TabsTrigger value="visual">{tr("Step through")}</TabsTrigger></TabsList></Tabs>{bottom === "visual" && <RunControls run={run} disabled={!reading?.chart} />}</div>
          <div className="min-h-0 flex-1">{bottom === "code" ? <ConsolePanel lines={lines} request={request} onAnswer={(v) => { inputs.current.push({ ...asked.current, value: v }); void execute(); }} /> : <DebugPanel run={run} />}</div>
        </div>
      </div>
    </div>
  );
}
