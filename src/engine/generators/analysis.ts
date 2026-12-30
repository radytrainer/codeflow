import type { Expr, FunctionDef, Program, Stmt } from "../ir/types";
import { assignedIn, blocksOf, exprVars, ownExprs, reads, walkExpr, walkStmts, writes } from "../ir/walk";

export interface Scope { fn: FunctionDef | null; body: Stmt[] }
export const scopesOf = (p: Program): Scope[] => [{ fn: null, body: p.body }, ...p.functions.map((fn) => ({ fn, body: fn.body }))];

/** Finds variables that always hold whole numbers, so Python only gets int(...) where it is needed. */
export function integerAnalysis(p: Program) {
  const key = (fn: string | null, v: string) => `${fn ?? ""}.${v}`;
  const notInt = new Set<string>(), locals = new Map<string | null, Set<string>>();
  for (const s of scopesOf(p)) locals.set(s.fn?.name ?? null, new Set([...assignedIn(s.body), ...(s.fn?.params ?? [])]));
  const resolve = (fn: string | null, v: string) => key(locals.get(fn)?.has(v) ? fn : null, v);

  const isInt = (e: Expr, fn: string | null): boolean => {
    switch (e.k) {
      case "num": return Number.isInteger(e.v) && !e.float;
      case "var": return !notInt.has(resolve(fn, e.name)) && (locals.get(fn)?.has(e.name) || locals.get(null)!.has(e.name)) === true;
      case "neg": return isInt(e.e, fn);
      case "bin": return e.op !== "/" && e.op !== "**" && isInt(e.l, fn) && isInt(e.r, fn);
      case "call":
        if (["len", "int", "floor", "ceil"].includes(e.name) || (e.name === "round" && e.args.length === 1)) return true;
        if (["abs", "min", "max"].includes(e.name) && (e.name === "abs" || e.args.length > 1)) return e.args.every((a) => isInt(a, fn));
        return false;
      default: return false;
    }
  };
  let changed = true;
  const mark = (k: string, ok: boolean) => { if (!ok && !notInt.has(k)) { notInt.add(k); changed = true; } };
  const calledFns = new Set<string>();
  while (changed) {
    changed = false;
    for (const { fn, body } of scopesOf(p)) {
      const f = fn?.name ?? null;
      const onCall = (name: string, args: Expr[]) => {
        calledFns.add(name);
        p.functions.find((x) => x.name === name)?.params.forEach((q, i) => mark(key(name, q), !!args[i] && isInt(args[i], f)));
      };
      walkStmts(body, (s) => {
        const w = writes(s);
        if (w) {
          let ok = false;
          if (s.type === "assignment") ok = isInt(s.value, f);
          else if (s.type === "input") ok = s.inputType === "integer";
          else if (s.type === "for") ok = true;
          mark(resolve(f, w), ok);
        }
        if (s.type === "call") onCall(s.name, s.args);
        ownExprs(s).forEach((e) => walkExpr(e, (x) => x.k === "call" && onCall(x.name, x.args)));
      });
    }
  }
  p.functions.forEach((f) => !calledFns.has(f.name) && f.params.forEach((q) => notInt.add(key(f.name, q))));
  return (fn: string | null) => (e: Expr) => isInt(e, fn);
}

/** Decides where JavaScript variables are declared so they stay visible everywhere they are used. */
export function declarationPlan(p: Program, scope: Scope) {
  const usedByFunctions = new Set<string>();
  if (!scope.fn)
    for (const f of p.functions) {
      const local = new Set([...f.params, ...assignedIn(f.body)]);
      walkStmts(f.body, (s) => reads(s).forEach((v) => !local.has(v) && usedByFunctions.add(v)));
    }
  const params = new Set(scope.fn?.params ?? []);
  const inline = new Map<string, "let" | "const">(), hoisted: string[] = [], simpleLoops = new Set<string>();

  const mentions = (s: Stmt, v: string): boolean =>
    writes(s) === v || reads(s).has(v) || blocksOf(s).some((b) => b.some((x) => mentions(x, v)));

  /** Loop variables that live only inside loops that define them. */
  const loopOnly = (v: string, stmts: Stmt[]): boolean =>
    stmts.every((s) => {
      if ((s.type === "for" || s.type === "forEach") && s.variable === v)
        return !ownExprs(s).some((e) => exprVars(e).has(v)) && !assignedIn(s.body).has(v);
      return writes(s) !== v && !reads(s).has(v) && blocksOf(s).every((b) => loopOnly(v, b));
    });

  const decide = (v: string, block: Stmt[], count: number): boolean => {
    const using = block.filter((s) => mentions(s, v));
    const first = using[0];
    if (!first) return false;
    const plain = first.type === "assignment" || first.type === "input" || first.type === "call" || first.type === "arrayOp";
    if (plain && writes(first) === v && !reads(first).has(v)) { inline.set(first.id, count === 1 ? "const" : "let"); return true; }
    if (using.length === 1 && !usedByFunctions.has(v) && writes(first) !== v && !reads(first).has(v)) {
      const inner = blocksOf(first).filter((b) => b.some((s) => mentions(s, v)));
      if (inner.length === 1) return decide(v, inner[0], count);
    }
    return false;
  };
  for (const v of assignedIn(scope.body)) {
    if (params.has(v)) continue;
    let count = 0;
    walkStmts(scope.body, (s) => { if (writes(s) === v) count++; });
    if (!usedByFunctions.has(v) && loopOnly(v, scope.body)) { simpleLoops.add(v); continue; }
    if (!decide(v, scope.body, count)) hoisted.push(v);
  }
  return { inline, hoisted, simpleLoops };
}

export interface GeneratedCode { code: string; /** Block id for each line (index 0 = line 1). */ lineMap: (string | null)[] }
export class Writer {
  lines: string[] = [];
  map: (string | null)[] = [];
  depth = 0;
  constructor(private indent: string) {}
  add(text: string, id: string | null = null) { this.lines.push(text ? this.indent.repeat(this.depth) + text : ""); this.map.push(id); }
  block(fn: () => void) { this.depth++; fn(); this.depth--; }
  done(): GeneratedCode {
    while (this.lines.at(-1) === "") { this.lines.pop(); this.map.pop(); }
    return { code: this.lines.join("\n") + (this.lines.length ? "\n" : ""), lineMap: this.map };
  }
}
export const inputPrompt = (variable: string, prompt?: Expr): Expr => prompt ?? { k: "str", v: `Enter ${variable}: ` };
/** Exclusive end of a counting loop. */
export function rangeEnd(stop: Expr, inclusive: boolean, down: boolean): Expr {
  if (!inclusive) return stop;
  if (stop.k === "num") return { ...stop, v: stop.v + (down ? -1 : 1) };
  return { k: "bin", op: down ? "-" : "+", l: stop, r: { k: "num", v: 1 } };
}
