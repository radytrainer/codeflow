import { programToFlowchart } from "@/engine/flowchart/from-ir";
import type { Flowchart } from "@/engine/flowchart/types";
import { generateJavaScript } from "@/engine/generators/javascript";
import { generatePython } from "@/engine/generators/python";
import { finalVariables, runProgram } from "@/engine/interpreters/interpreter";
import { display } from "@/engine/interpreters/values";
import type { Program } from "@/engine/ir/types";
import { javascriptToProgram } from "@/engine/parsers/javascript";
import type { ParseResult } from "@/engine/parsers/common";
import { blocksUsed } from "@/engine/learning/grading";

export type SourceLanguage = "python" | "javascript";
export type PythonParser = (source: string) => Promise<ParseResult>;
export class ContentError extends Error {}

export interface CompiledProgram { program: Program; python: string; javascript: string; flowchart: Flowchart }

/** Turns author source into every representation. The author's own source is preserved. */
export async function compileSource(source: string, language: SourceLanguage, parsePython: PythonParser, label = "code"): Promise<CompiledProgram> {
  const r = language === "python" ? await parsePython(source) : javascriptToProgram(source);
  if (!r.program) {
    const i = r.issues.find((x) => x.severity === "error");
    throw new ContentError(`The ${label} could not be converted${i?.line ? ` (line ${i.line})` : ""}: ${i?.message ?? "unknown problem"}`);
  }
  return {
    program: r.program, flowchart: programToFlowchart(r.program),
    python: language === "python" ? source : generatePython(r.program).code,
    javascript: language === "javascript" ? source : generateJavaScript(r.program).code,
  };
}
/** Expected output is always produced by the reference solution, so tests cannot contradict it. */
export function expectedOutput(p: Program, inputs: string[]): string {
  const r = runProgram(p, inputs);
  if (r.error) throw new ContentError(`The solution fails for the inputs [${inputs.join(", ")}]: ${r.error}`);
  return r.output.join("\n");
}
export function checkRequired(p: Program, required: string[]) {
  const used = blocksUsed(p), missing = required.filter((r) => !used.has(r));
  if (missing.length) throw new ContentError(`The solution does not use the required block(s): ${missing.join(", ")}.`);
}

export interface PredictQuestion { kind: string; prompt: string; options: string[]; answer: string; explanation: string }
/** Creates Predict questions whose answers come from running the program. */
export function predictQuestions(p: Program, inputs: string[], ask: string[]): PredictQuestion[] {
  const r = runProgram(p, inputs);
  if (r.error) throw new ContentError(`The program to predict fails: ${r.error}`);
  const vars = finalVariables(p, inputs);
  return ask.map((a): PredictQuestion => {
    if (a === "output") return { kind: "text", prompt: "What will the program display? Write each output on its own line.", options: [], answer: r.output.join("\n"), explanation: "" };
    if (a === "iterations") return { kind: "text", prompt: "How many loop repetitions run in total?", options: [], answer: String(r.iterations), explanation: "" };
    if (a === "decisions") return { kind: "text", prompt: "Write the answer of each decision in the order they run, for example: TRUE FALSE", options: [], answer: r.decisions.join(" "), explanation: "" };
    const name = a.replace(/^var:/, "");
    if (!(name in vars)) throw new ContentError(`The program has no variable called "${name}".`);
    return { kind: "text", prompt: `What is the final value of ${name}?`, options: [], answer: display(vars[name]), explanation: "" };
  });
}
