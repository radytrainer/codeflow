import { generateJavaScript } from "@/engine/generators/javascript";
import { generatePython } from "@/engine/generators/python";
import type { Program } from "@/engine/ir/types";
import { javascriptToProgram } from "@/engine/parsers/javascript";
import { pythonAstToProgram } from "@/engine/parsers/python";
import { PYTHON_AST_SCRIPT } from "@/engine/parsers/python-script";
import { loadPyodide } from "pyodide";

let boot: ReturnType<typeof loadPyodide> | undefined;
const py = () => (boot ??= loadPyodide({ indexURL: `${process.cwd()}/node_modules/pyodide` }).then((p) => { p.runPython(PYTHON_AST_SCRIPT); return p; }));

export async function parsePy(src: string) { return pythonAstToProgram(JSON.parse((await py()).globals.get("__cf_parse")(src))); }
export async function fromPy(src: string): Promise<Program> {
  const r = await parsePy(src);
  if (!r.program) throw new Error(JSON.stringify(r.issues));
  return r.program;
}
export function fromJs(src: string): Program {
  const r = javascriptToProgram(src);
  if (!r.program) throw new Error(JSON.stringify(r.issues) + "\n" + src);
  return r.program;
}
/** Runs real CPython (Pyodide) with prepared input. */
export async function runPy(code: string, inputs: string[]) {
  const p = await py();
  const out: string[] = [];
  p.setStdout({ batched: (s: string) => out.push(s) });
  p.globals.set("__in", p.toPy(inputs));
  p.runPython("__it = iter(__in)\ndef input(prompt=''):\n    return next(__it)\n");
  p.runPython(code);
  return out.join("\n");
}
export function runJs(code: string, inputs: string[]) {
  const out: string[] = [], q = [...inputs];
  const fmt = (v: unknown): string => (Array.isArray(v) ? `[${v.map((x) => (typeof x === "string" ? `'${x}'` : fmt(x))).join(", ")}]` : String(v));
  new Function("console", "prompt", `"use strict";${code}`)({ log: (...a: unknown[]) => out.push(a.map(fmt).join(" ")) }, () => q.shift());
  return out.join("\n");
}
export { generateJavaScript, generatePython };
