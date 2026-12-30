"use client";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { programToFlowchart } from "@/engine/flowchart/from-ir";
import { generateJavaScript } from "@/engine/generators/javascript";
import { generatePython } from "@/engine/generators/python";
import { interpret, type ExecEvent } from "@/engine/interpreters/interpreter";
import { javascriptToProgram } from "@/engine/parsers/javascript";
import { Button } from "@/components/ui";
import { useTr } from "#tr";
const FlowCanvas = dynamic(() => import("./canvas").then((m) => m.FlowCanvas), { ssr: false });
const SOURCE = `const score = Number(prompt("Score"));\nif (score >= 50) {\n  console.log("PASS");\n} else {\n  console.log("FAIL");\n}`;

/** The real engine on the landing page: change the input and watch which path runs. */
export function LiveDemo() {
  const tr = useTr();
  const { program, chart } = useMemo(() => { const p = javascriptToProgram(SOURCE).program!; return { program: p, chart: programToFlowchart(p) }; }, []);
  const [score, setScore] = useState(72), [lang, setLang] = useState<"python" | "javascript">("python"), [at, setAt] = useState(0);
  const events = useMemo(() => {
    const out: ExecEvent[] = [], g = interpret(program);
    let r = g.next();
    while (!r.done) { if (r.value.kind === "need-input") r = g.next(String(score)); else { out.push(r.value as ExecEvent); r = g.next(); } }
    return out;
  }, [program, score]);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setAt(events.length - 1);
    setAt(0);
    const t = setInterval(() => setAt((i) => (i >= events.length + 1 ? 0 : i + 1)), 900);
    return () => clearInterval(t);
  }, [events]);
  const e = events[Math.min(at, events.length - 1)], code = lang === "python" ? generatePython(program) : generateJavaScript(program), active = code.lineMap.indexOf(e.nodeId);
  const output = events.slice(0, at + 1).flatMap((x) => (x.output === undefined ? [] : [x.output])).join("\n");
  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-lg">
      <div className="flex flex-wrap items-center gap-3 border-b px-4 py-3"><label className="flex flex-1 items-center gap-3 text-sm"><span className="whitespace-nowrap font-mono">{tr("score = {score}", { score })}</span><input type="range" min={0} max={100} value={score} onChange={(x) => setScore(Number(x.target.value))} className="w-full accent-(--primary)" aria-label={tr("Score")} /></label></div>
      <div className="grid sm:grid-cols-2">
        <div className="h-96 border-b sm:border-b-0 sm:border-r"><FlowCanvas chart={chart} activeNode={e.nodeId} activeEdge={e.kind === "end" ? null : { source: e.nodeId, handle: e.handle ?? "out" }} minimap={false} /></div>
        <div className="flex flex-col">
          <div className="flex gap-1 border-b p-2">{(["python", "javascript"] as const).map((l) => <Button key={l} size="sm" variant={lang === l ? "soft" : "ghost"} aria-pressed={lang === l} onClick={() => setLang(l)}>{l === "python" ? tr("Python") : tr("JavaScript")}</Button>)}</div>
          <pre className="flex-1 overflow-x-auto py-3 font-mono text-[13px] leading-6">{code.code.trimEnd().split("\n").map((l, i) => <div key={i} className={`px-4 ${i === active ? "bg-accent" : ""}`}>{l || " "}</div>)}</pre>
          <div className="border-t px-4 py-3 font-mono text-sm"><span className="font-sans text-xs text-muted-foreground">{tr("Output")}</span><p className="min-h-5">{output || " "}</p></div>
        </div>
      </div>
    </div>
  );
}
