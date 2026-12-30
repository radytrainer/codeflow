import type { FunctionDef, Issue, Program, Stmt } from "../ir/types";
import { hasErrors } from "../ir/types";
import { validateProgram } from "../validators/program";

export interface ParseResult { program: Program | null; issues: Issue[] }
export class Unsupported extends Error {
  constructor(message: string, public line?: number, public column?: number) { super(message); }
}
export const MAX_SOURCE = 20_000;

export class Builder {
  issues: Issue[] = [];
  functions: FunctionDef[] = [];
  private n = 0;
  id(kind: string) { return `${kind}-${++this.n}`; }
  /** Runs a conversion step, recording unsupported syntax and continuing with the next statement. */
  attempt<T>(fn: () => T, fallback: T): T {
    try { return fn(); } catch (e) {
      if (!(e instanceof Unsupported)) throw e;
      this.issues.push({ severity: "error", message: e.message, line: e.line, column: e.column });
      return fallback;
    }
  }
  finish(body: Stmt[]): ParseResult {
    if (this.n > 390) this.issues.push({ severity: "error", message: "This program is too large to draw as a flowchart." });
    if (hasErrors(this.issues)) return { program: null, issues: this.issues };
    const program: Program = { version: 1, startId: "start", endId: "end", functions: this.functions, body };
    const issues = [...this.issues, ...validateProgram(program)];
    return { program: hasErrors(issues) ? null : program, issues };
  }
}
