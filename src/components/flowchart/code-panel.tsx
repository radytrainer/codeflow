"use client";
import { Check as Tick, Copy, Download } from "lucide-react";
import { useMemo, useState } from "react";
import { generateJavaScript } from "@/engine/generators/javascript";
import { generatePython } from "@/engine/generators/python";
import type { Issue, Program } from "@/engine/ir/types";
import { explainProgram } from "@/engine/learning/explain";
import { CodeEditor } from "@/components/code-editor/code-editor";
import type { CodeLanguage } from "@/features/execution/code-runner";
import { Button, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui";
import { download } from "@/lib/client";
import { LANGUAGE_NAMES } from "@/components/mission/labels";
import { useTr } from "#tr";

/** Generated Python and JavaScript plus a plain-language explanation. */
export function CodePanel({ program, issues, activeNode, only }: { program: Program | null; issues: Issue[]; activeNode?: string | null; only?: CodeLanguage }) {
  const tr = useTr();
  const [tab, setTab] = useState<string>(only ?? "python"), [copied, setCopied] = useState(false);
  const code = useMemo(() => (program ? { python: generatePython(program), javascript: generateJavaScript(program) } : null), [program]);
  const steps = useMemo(() => (program ? explainProgram(program) : []), [program]);
  const lang = tab === "javascript" ? "javascript" : "python", errors = issues.filter((i) => i.severity === "error");
  const line = (l: CodeLanguage) => (activeNode && code ? code[l].lineMap.indexOf(activeNode) + 1 || null : null);
  const copy = async () => { await navigator.clipboard.writeText(code![lang].code); setCopied(true); setTimeout(() => setCopied(false), 1500); };
  return (
    <Tabs value={tab} onValueChange={setTab} className="flex h-full min-h-0 flex-col">
      <div className="flex items-center justify-between gap-1 border-b px-2 py-1.5">
        <TabsList>{only !== "javascript" && <TabsTrigger value="python">{tr("Python")}</TabsTrigger>}{only !== "python" && <TabsTrigger value="javascript">{tr("JavaScript")}</TabsTrigger>}<TabsTrigger value="explain">{tr("Explain")}</TabsTrigger></TabsList>
        {tab !== "explain" && code && <span className="flex"><Button size="icon" variant="ghost" aria-label={tr("Copy code")} title={tr("Copy code")} onClick={copy}>{copied ? <Tick /> : <Copy />}</Button><Button size="icon" variant="ghost" aria-label={tr("Download code")} title={tr("Download code")} onClick={() => download(lang === "python" ? "program.py" : "program.js", code[lang].code)}><Download /></Button></span>}
      </div>
      {!code ? <div className="overflow-y-auto p-4 text-sm" data-testid="conversion-errors"><p className="font-medium">{tr("Code appears when the flowchart is complete")}</p><ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted-foreground">{errors.slice(0, 6).map((i, n) => <li key={n}>{tr(i.message)}</li>)}</ul></div> : <>
        {(["python", "javascript"] as const).map((l) => <TabsContent key={l} value={l} className="min-h-0 flex-1" data-code={code[l].code} data-testid={`code-${l}`}><CodeEditor language={l} value={code[l].code} activeLine={line(l)} label={tr("Generated {n} code", { n: LANGUAGE_NAMES[l.toUpperCase()] })} /></TabsContent>)}
        <TabsContent value="explain" className="min-h-0 flex-1 overflow-y-auto p-4"><ol className="space-y-2 text-sm">{steps.map((s, i) => <li key={s.nodeId} className={`flex gap-2 rounded-md px-2 py-1 ${s.nodeId === activeNode ? "bg-accent" : ""}`} style={{ marginLeft: s.depth * 16 }}><span className="text-muted-foreground">{i + 1}.</span><span>{tr(s.text)}</span></li>)}</ol>{!steps.length && <p className="text-sm text-muted-foreground">{tr("The program has no steps between Start and End yet.")}</p>}</TabsContent>
      </>}
    </Tabs>
  );
}
