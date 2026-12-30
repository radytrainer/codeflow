import { runProgram } from "../interpreters/interpreter";
import type { Issue, Program } from "../ir/types";
import { walkProgram } from "../ir/walk";

export interface TestCaseSpec { id?: string; name: string; inputs: string[]; expected: string; hidden?: boolean }
export interface TestResult { testCaseId?: string; name: string; inputs: string[]; expected: string; actual: string; passed: boolean; error?: string; hidden?: boolean }
export interface GradeResult { passed: boolean; score: number; tests: TestResult[]; missingBlocks: string[]; issues: Issue[] }

/** Splits output so that 75 and 75.0, True and true, and extra spaces do not cause false failures. */
function normalize(s: string) {
  return s.trim().split(/\r?\n/).map((l) =>
    l.trim().replace(/"/g, "'").split(/([\s,:;()[\]$%=]+)/).map((w) => {
      if (/^\s+$/.test(w)) return " ";
      if (/^-?\d+(\.\d+)?$/.test(w)) return String(Number(Number(w).toFixed(6)));
      return w.replace(/^(True|False)$/, (x) => x.toLowerCase()).replace(/^None$/, "null").replace(/\s+/g, " ");
    }).join(""),
  ).join("\n");
}
export const sameOutput = (a: string, b: string) => normalize(a) === normalize(b);

export const BLOCK_NAMES: Record<string, string> = {
  input: "Input", output: "Output", process: "Process", decision: "Decision", loop: "Loop (For or While)", while: "While loop", for: "For loop",
  function: "Function", call: "Function call", return: "Return", array: "Array operation", break: "Break", continue: "Continue",
};
/** Block kinds used by a program, so graders can require a concept in both flowcharts and code. */
export function blocksUsed(p: Program): Set<string> {
  const used = new Set<string>();
  if (p.functions.length) used.add("function");
  walkProgram(p, (s) => {
    const kind = { assignment: "process", if: "decision", forEach: "for", arrayOp: "array" }[s.type as string] ?? s.type;
    used.add(kind);
    if (kind === "for" || kind === "while") used.add("loop");
    if (s.type === "assignment" && (s.indices?.length)) used.add("array");
    if (p.functions.some((f) => JSON.stringify(s).includes(`"name":"${f.name}"`))) used.add("call");
  });
  return used;
}

export function gradeProgram(p: Program, tests: TestCaseSpec[], requiredBlocks: string[] = []): GradeResult {
  const results = tests.map((t): TestResult => {
    const r = runProgram(p, t.inputs), actual = r.output.join("\n");
    return { testCaseId: t.id, name: t.name, inputs: t.inputs, expected: t.expected, actual, passed: !r.error && sameOutput(actual, t.expected), error: r.error, hidden: t.hidden };
  });
  const used = blocksUsed(p), missingBlocks = requiredBlocks.filter((b) => !used.has(b));
  const ok = results.filter((r) => r.passed).length;
  const score = Math.round((results.length ? ok / results.length : 1) * 80 + (requiredBlocks.length ? 1 - missingBlocks.length / requiredBlocks.length : 1) * 20);
  return { passed: ok === results.length && !missingBlocks.length, score, tests: results, missingBlocks, issues: [] };
}
