import "server-only";
import path from "node:path";
import { MAX_SOURCE, type ParseResult } from "@/engine/parsers/common";
import { pythonAstToProgram } from "@/engine/parsers/python";
import { PYTHON_AST_SCRIPT } from "@/engine/parsers/python-script";

type Parser = (source: string) => string;
const store = globalThis as unknown as { __cfPython?: Promise<Parser> };

async function boot(): Promise<Parser> {
  const { loadPyodide } = await import("pyodide");
  const py = await loadPyodide({ indexURL: path.join(process.cwd(), "node_modules", "pyodide") });
  py.runPython(PYTHON_AST_SCRIPT);
  return py.globals.get("__cf_parse") as Parser;
}
/** Reads Python source into IR on the server. The source is parsed by `ast.parse` and never executed. */
export async function parsePython(source: string): Promise<ParseResult> {
  if (source.length > MAX_SOURCE) return { program: null, issues: [{ severity: "error", message: "This program is too long." }] };
  try {
    const parse = await (store.__cfPython ??= boot());
    return pythonAstToProgram(JSON.parse(parse(source)));
  } catch (e) {
    store.__cfPython = undefined; // A fatal WebAssembly error leaves the instance unusable.
    console.error("Python parser failed", e);
    return { program: null, issues: [{ severity: "error", message: "This code could not be read. Simplify it and try again." }] };
  }
}
