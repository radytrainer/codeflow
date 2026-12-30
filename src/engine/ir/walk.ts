import type { Expr, Program, Stmt } from "./types";

export function walkExpr(e: Expr, fn: (e: Expr) => void): void {
  fn(e);
  switch (e.k) {
    case "list": e.items.forEach((x) => walkExpr(x, fn)); break;
    case "index": walkExpr(e.obj, fn); walkExpr(e.index, fn); break;
    case "bin": case "cmp": case "logic": walkExpr(e.l, fn); walkExpr(e.r, fn); break;
    case "not": case "neg": walkExpr(e.e, fn); break;
    case "call": e.args.forEach((x) => walkExpr(x, fn)); break;
    case "tpl": e.parts.forEach((x) => typeof x !== "string" && walkExpr(x, fn)); break;
  }
}
/** Expressions evaluated by the statement itself (not by nested statements). */
export function ownExprs(s: Stmt): Expr[] {
  switch (s.type) {
    case "assignment": return [...(s.indices ?? []), s.value];
    case "input": return s.prompt ? [s.prompt] : [];
    case "output": return s.values;
    case "if": case "while": return [s.condition];
    case "for": return [s.start, s.stop, s.step];
    case "forEach": return [s.iterable];
    case "call": return s.args;
    case "return": return s.value ? [s.value] : [];
    case "arrayOp": return [s.index, s.value].filter((x): x is Expr => !!x);
    default: return [];
  }
}
export function blocksOf(s: Stmt): Stmt[][] {
  if (s.type === "if") return [s.then, s.else];
  if (s.type === "while" || s.type === "for" || s.type === "forEach") return [s.body];
  return [];
}
export function walkStmts(stmts: Stmt[], fn: (s: Stmt) => void): void {
  for (const s of stmts) { fn(s); blocksOf(s).forEach((b) => walkStmts(b, fn)); }
}
export function walkProgram(p: Program, fn: (s: Stmt) => void) {
  p.functions.forEach((f) => walkStmts(f.body, fn));
  walkStmts(p.body, fn);
}
/** Name bound (created or overwritten) by this statement, if any. */
export function writes(s: Stmt): string | undefined {
  if (s.type === "assignment") return s.indices?.length ? undefined : s.variable;
  if (s.type === "input" || s.type === "for" || s.type === "forEach") return s.variable;
  if (s.type === "call" || s.type === "arrayOp") return s.assignTo;
}
/** Names whose value may change when the statement runs, including mutated arrays. */
export function mutates(s: Stmt): string[] {
  const out = [writes(s)];
  if (s.type === "assignment") out.push(s.variable);
  if (s.type === "arrayOp") out.push(s.array);
  return out.filter((x): x is string => !!x);
}
export function exprVars(e: Expr): Set<string> {
  const out = new Set<string>();
  walkExpr(e, (x) => { if (x.k === "var") out.add(x.name); });
  return out;
}
export function reads(s: Stmt): Set<string> {
  const out = new Set<string>();
  ownExprs(s).forEach((e) => exprVars(e).forEach((v) => out.add(v)));
  if (s.type === "arrayOp") out.add(s.array);
  if (s.type === "assignment" && s.indices?.length) out.add(s.variable);
  return out;
}
export function assignedIn(stmts: Stmt[]): Set<string> {
  const out = new Set<string>();
  walkStmts(stmts, (s) => { const w = writes(s); if (w) out.add(w); });
  return out;
}
export function mutatedIn(stmts: Stmt[]): Set<string> {
  const out = new Set<string>();
  walkStmts(stmts, (s) => mutates(s).forEach((v) => out.add(v)));
  return out;
}
