"use client";
import { MAX_SOURCE, type ParseResult } from "@/engine/parsers/common";
import { pythonAstToProgram } from "@/engine/parsers/python";
import { PYTHON_AST_SCRIPT } from "@/engine/parsers/python-script";
import type { CodeLanguage } from "@/features/execution/code-runner";

let worker: Worker | null = null, next = 0;
const waiting = new Map<number, (r: ParseResult) => void>();
const fail = (message: string): ParseResult => ({ program: null, issues: [{ severity: "error", message }] });

function parsePython(source: string): Promise<ParseResult> {
  if (!worker) {
    const drop = (m: string) => { worker?.terminate(); worker = null; waiting.forEach((f) => f(fail(m))); waiting.clear(); };
    worker = new Worker("/workers/python.js");
    worker.onmessage = ({ data }) => {
      if (data.type === "ast") { waiting.get(data.id)?.(pythonAstToProgram(JSON.parse(data.json))); waiting.delete(data.id); }
      if (data.type === "failed") drop("Python could not be loaded. Reload the page and try again.");
    };
    worker.onerror = () => drop("Python could not be loaded. Reload the page and try again.");
  }
  const id = ++next;
  return new Promise((ok) => { waiting.set(id, ok); worker!.postMessage({ kind: "parse", id, source, script: PYTHON_AST_SCRIPT }); });
}
/** Converts code to IR in the browser, using Python's own parser or Babel. */
export async function parseCode(source: string, language: CodeLanguage): Promise<ParseResult> {
  if (source.length > MAX_SOURCE) return fail("This program is too long.");
  if (language === "python") return parsePython(source);
  return (await import("@/engine/parsers/javascript")).javascriptToProgram(source);
}
