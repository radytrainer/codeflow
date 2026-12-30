import { BUILTINS, HELPER_NAMES, isBuiltin, RESERVED } from "../ir/builtins";
import type { Issue, Program, Stmt } from "../ir/types";
import { assignedIn, blocksOf, ownExprs, reads, walkExpr, walkProgram, writes } from "../ir/walk";

/** Semantic checks shared by flowcharts and parsed code. */
export function validateProgram(p: Program): Issue[] {
  const issues: Issue[] = [];
  const err = (message: string, s?: { id: string; line?: number }, severity: Issue["severity"] = "error") =>
    issues.push({ severity, message, nodeId: s?.id, line: s?.line });

  const called = new Set<string>();
  walkProgram(p, (s) => {
    if (s.type === "call") called.add(s.name);
    ownExprs(s).forEach((e) => walkExpr(e, (x) => { if (x.k === "call") called.add(x.name); }));
  });
  const checkName = (name: string, s: { id: string; line?: number }, what = "variable") => {
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name))
      err(name ? `"${name}" is not a valid ${what} name. Use letters, numbers and _ and do not start with a number.` : `Give this block a ${what} name.`, s);
    else if (RESERVED.has(name)) err(`"${name}" is a reserved word in Python or JavaScript. Choose another ${what} name.`, s);
    else if (HELPER_NAMES.has(name) || (isBuiltin(name) && called.has(name)))
      err(`"${name}" is the name of a built-in function. Choose another ${what} name.`, s);
  };

  const fns = new Map(p.functions.map((f) => [f.name, f]));
  const seen = new Set<string>();
  for (const f of p.functions) {
    checkName(f.name, f, "function");
    if (isBuiltin(f.name)) err(`"${f.name}" is already a built-in function. Choose another name.`, f);
    if (seen.has(f.name)) err(`There are two functions called "${f.name}".`, f);
    seen.add(f.name);
    f.params.forEach((x) => checkName(x, f, "parameter"));
    if (new Set(f.params).size !== f.params.length) err(`Function "${f.name}" repeats a parameter name.`, f);
  }
  const checkCall = (name: string, n: number, s: Stmt) => {
    const f = fns.get(name);
    const [min, max] = f ? [f.params.length, f.params.length] : (isBuiltin(name) ? BUILTINS[name] : [-1, -1]);
    if (min < 0) return err(`Function "${name}" does not exist. Add a Function block for it or check the spelling.`, s);
    if (n < min || n > max) err(`"${name}" needs ${min === max ? min : `${min} to ${max}`} value(s) but received ${n}.`, s);
  };

  const globals = assignedIn(p.body);
  const visit = (stmts: Stmt[], inLoop: boolean, fn: boolean, known: Set<string>) => {
    for (const s of stmts) {
      const w = writes(s);
      if (w !== undefined) checkName(w, s);
      if (w && fns.has(w)) err(`"${w}" is both a function and a variable. Rename one of them.`, s);
      if ((s.type === "assignment" && s.indices?.length) || s.type === "arrayOp") checkName(s.type === "arrayOp" ? s.array : s.variable, s);
      for (const v of reads(s))
        if (/^[A-Za-z_]\w*$/.test(v) && !known.has(v))
          err(fns.has(v) || isBuiltin(v) ? `To use the function "${v}", call it with brackets: ${v}(...).` : `"${v}" never receives a value. Add quotes if it is text, or set it first.`, s);
      ownExprs(s).forEach((e) => walkExpr(e, (x) => { if (x.k === "call") checkCall(x.name, x.args.length, s); }));
      if (s.type === "call") checkCall(s.name, s.args.length, s);
      if (s.type === "for" && s.step.k === "num" && s.step.v === 0) err("The step of a For loop cannot be 0.", s);
      if ((s.type === "break" || s.type === "continue") && !inLoop) err(`${s.type === "break" ? "Break" : "Continue"} can only be used inside a loop.`, s);
      if (s.type === "return" && !fn) err("Return can only be used inside a function.", s);
      const loop = inLoop || s.type === "while" || s.type === "for" || s.type === "forEach";
      blocksOf(s).forEach((b) => visit(b, loop, fn, known));
    }
  };
  for (const f of p.functions) visit(f.body, false, true, new Set([...globals, ...f.params, ...assignedIn(f.body)]));
  visit(p.body, false, false, globals);
  return issues;
}
