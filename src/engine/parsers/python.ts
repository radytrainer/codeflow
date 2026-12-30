import { isBuiltin } from "../ir/builtins";
import { neg, tpl } from "../ir/expression";
import type { BinOp, CmpOp, Expr, InputStmt, Stmt } from "../ir/types";
import { Builder, type ParseResult, Unsupported } from "./common";

export interface PyNode { _t: string; lineno?: number; col_offset?: number; [k: string]: unknown }
export type PythonAst = { ast?: PyNode; error?: { message: string; line: number | null; column: number | null } };

const BIN: Record<string, BinOp> = { Add: "+", Sub: "-", Mult: "*", Div: "/", FloorDiv: "//", Mod: "%", Pow: "**" };
const CMP: Record<string, CmpOp> = { Eq: "==", NotEq: "!=", Lt: "<", LtE: "<=", Gt: ">", GtE: ">=", In: "in", Is: "==", IsNot: "!=" };
const NAMES: Record<string, string> = {
  ListComp: "List comprehensions", Dict: "Dictionaries", Set: "Sets", Tuple: "Tuples", Lambda: "Lambda functions", IfExp: "One-line if expressions",
  Slice: "Slices like a[1:3]", Try: "try / except", With: "with blocks", ClassDef: "Classes", AsyncFunctionDef: "Async functions", Match: "match statements",
  Global: "The global keyword", Import: "Importing modules", ImportFrom: "Importing modules", Delete: "del", Raise: "raise", Assert: "assert", GeneratorExp: "Generator expressions",
};

/** Converts Python's AST (as JSON) to IR. */
export function pythonAstToProgram(input: PythonAst): ParseResult {
  const b = new Builder();
  if (input.error || !input.ast) {
    const e = input.error;
    return { program: null, issues: [{ severity: "error", message: `Syntax error: ${e?.message ?? "unknown"}`, line: e?.line ?? undefined, column: e?.column ?? undefined }] };
  }
  const nodes = (v: unknown) => (v ?? []) as PyNode[], one = (v: unknown) => v as PyNode;
  const bad = (n: PyNode, msg?: string): never => {
    throw new Unsupported(msg ?? `${NAMES[n._t] ?? `"${n._t}"`} cannot be converted to a flowchart yet.`, n.lineno, (n.col_offset ?? 0) + 1);
  };
  const plainArgs = (c: PyNode) => {
    if (nodes(c.keywords).length) bad(c, "Named arguments such as end= or sep= are not supported in flowcharts.");
    return nodes(c.args).map((a) => (a._t === "Starred" ? bad(a, "The * argument is not supported.") : a));
  };
  const fnName = (c: PyNode) => (one(c.func)._t === "Name" ? (one(c.func).id as string) : null);

  const expr = (n: PyNode): Expr => {
    switch (n._t) {
      case "Constant":
        if (n.kind === "int") return { k: "num", v: n.value as number };
        if (n.kind === "float") return { k: "num", v: n.value as number, float: true };
        if (n.kind === "str") return { k: "str", v: n.value as string };
        if (n.kind === "bool") return { k: "bool", v: n.value as boolean };
        if (n.kind === "NoneType") return { k: "null" };
        return bad(n, n.kind === "bigint" ? "This whole number is too large." : `Values of type ${n.kind} are not supported.`);
      case "Name": return { k: "var", name: n.id as string };
      case "List": return { k: "list", items: nodes(n.elts).map(expr) };
      case "Subscript": return one(n.slice)._t === "Slice" ? bad(one(n.slice)._t ? { ...one(n.slice), lineno: n.lineno, col_offset: n.col_offset } : n) : { k: "index", obj: expr(one(n.value)), index: expr(one(n.slice)) };
      case "BinOp": {
        const op = BIN[one(n.op)._t];
        if (!op) return bad(n, "Bitwise operators are not supported.");
        const l = one(n.left);
        if (op === "%" && l._t === "Constant" && l.kind === "str") return bad(n, 'Use f"..." instead of % to build text.');
        return { k: "bin", op, l: expr(l), r: expr(one(n.right)) };
      }
      case "UnaryOp": {
        const e = expr(one(n.operand)), op = one(n.op)._t;
        return op === "Not" ? { k: "not", e } : op === "USub" ? neg(e) : op === "UAdd" ? e : bad(n, "Bitwise operators are not supported.");
      }
      case "BoolOp": return nodes(n.values).map(expr).reduce((l, r) => ({ k: "logic", op: one(n.op)._t === "And" ? "and" : "or", l, r }));
      case "Compare": {
        let l = expr(one(n.left)), out: Expr | null = null;
        nodes(n.ops).forEach((op, i) => {
          const r = expr(nodes(n.comparators)[i]);
          const c: Expr = op._t === "NotIn" ? { k: "not", e: { k: "cmp", op: "in", l, r } } : { k: "cmp", op: CMP[op._t], l, r };
          out = out ? { k: "logic", op: "and", l: out, r: c } : c;
          l = r;
        });
        return out!;
      }
      case "JoinedStr":
        return tpl(nodes(n.values).map((v) => {
          if (v._t === "Constant") return v.value as string;
          if (v.format_spec || v.conversion !== -1) return bad(n, "Format codes such as {x:.2f} are not supported. Use round(x, 2).");
          return expr(one(v.value));
        }));
      case "Call": return call(n);
      default: return bad(n);
    }
  };
  const call = (n: PyNode): Expr => {
    const f = one(n.func), args = plainArgs(n);
    if (f._t === "Attribute") {
      const attr = f.attr as string, obj = one(f.value);
      if (obj._t === "Name" && obj.id === "math") {
        if (["sqrt", "floor", "ceil"].includes(attr)) return { k: "call", name: attr, args: args.map(expr) };
        if (attr === "pow" && args.length === 2) return { k: "bin", op: "**", l: expr(args[0]), r: expr(args[1]) };
        return bad(n, `math.${attr} is not supported.`);
      }
      const m = ({ upper: "upper", lower: "lower", strip: "trim" } as Record<string, string>)[attr];
      if (m && !args.length) return { k: "call", name: m, args: [expr(obj)] };
      if (["append", "insert", "remove", "pop", "sort", "reverse"].includes(attr)) return bad(n, `Put .${attr}() on its own line so it becomes one block.`);
      return bad(n, `The method .${attr}() is not supported in flowcharts.`);
    }
    const name = fnName(n);
    if (!name) return bad(n, "This kind of function call is not supported.");
    if (name === "input") return bad(n, "Use input() on its own line: name = input(...), int(input(...)) or float(input(...)).");
    if (name === "print") return bad(n, "print() must be on its own line.");
    if (name === "pow" && args.length === 2) return { k: "bin", op: "**", l: expr(args[0]), r: expr(args[1]) };
    if (name === "range" || name === "list") return bad(n, `${name}() can only be used directly in a for loop.`);
    if (!isBuiltin(name) && !fnNames.has(name)) return bad(n, `Function "${name}" is not defined or is not supported in flowcharts.`);
    return { k: "call", name, args: args.map(expr) };
  };
  const asInput = (n: PyNode): Pick<InputStmt, "inputType" | "prompt"> | null => {
    if (n._t !== "Call") return null;
    const name = fnName(n), args = nodes(n.args);
    if (name === "input") return { inputType: "text", ...(args[0] ? { prompt: expr(args[0]) } : {}) };
    if ((name === "int" || name === "float") && args.length === 1 && args[0]._t === "Call" && fnName(args[0]) === "input")
      return { ...asInput(args[0])!, inputType: name === "int" ? "integer" : "number" };
    return null;
  };

  const block = (list: unknown): Stmt[] => nodes(list).flatMap((s) => b.attempt(() => stmt(s), []));
  const arrayCall = (n: PyNode, assignTo?: string): Stmt | null => {
    if (n._t !== "Call" || one(n.func)._t !== "Attribute") return null;
    const f = one(n.func), op = f.attr as string, obj = one(f.value);
    if (!["append", "insert", "remove", "pop", "sort", "reverse"].includes(op)) return null;
    if (obj._t !== "Name") return bad(n, `.${op}() must be used on a named list.`);
    const args = plainArgs(n).map(expr), base = { type: "arrayOp" as const, id: b.id("array"), line: n.lineno, array: obj.id as string };
    if (op === "append" && args.length === 1 && !assignTo) return { ...base, op, value: args[0] };
    if (op === "remove" && args.length === 1 && !assignTo) return { ...base, op, value: args[0] };
    if (op === "insert" && args.length === 2 && !assignTo) return { ...base, op, index: args[0], value: args[1] };
    if (op === "pop" && args.length <= 1) return { ...base, op, ...(args[0] ? { index: args[0] } : {}), ...(assignTo ? { assignTo } : {}) };
    if ((op === "sort" || op === "reverse") && !args.length && !assignTo) return { ...base, op };
    return bad(n, `This use of .${op}() is not supported.`);
  };
  const assign = (target: PyNode, value: PyNode, line?: number): Stmt[] => {
    if (target._t === "Name") {
      const variable = target.id as string, inp = asInput(value);
      if (inp) return [{ type: "input", id: b.id("input"), line, variable, ...inp }];
      const arr = arrayCall(value, variable);
      if (arr) return [{ ...arr, line } as Stmt];
      const name = value._t === "Call" ? fnName(value) : null;
      if (name && fnNames.has(name)) return [{ type: "call", id: b.id("call"), line, name, args: plainArgs(value).map(expr), assignTo: variable }];
      return [{ type: "assignment", id: b.id("process"), line, variable, value: expr(value) }];
    }
    if (target._t === "Subscript") {
      const indices: Expr[] = [];
      let t = target;
      while (t._t === "Subscript") { indices.unshift(expr(one(t.slice))); t = one(t.value); }
      if (t._t !== "Name") return bad(target, "Only named lists can be changed.");
      if (asInput(value)) return bad(value, "Store the input in a variable first, then put it in the list.");
      return [{ type: "assignment", id: b.id("process"), line, variable: t.id as string, indices, value: expr(value) }];
    }
    return bad(target, target._t === "Tuple" ? "Assign one variable per line (a, b = ... is not supported)." : undefined);
  };

  const stmt = (n: PyNode): Stmt[] => {
    const line = n.lineno;
    switch (n._t) {
      case "Pass": return [];
      case "Import": return nodes(n.names).every((x) => x.name === "math" && !x.asname) ? [] : bad(n, 'Only "import math" is supported in flowcharts.');
      case "Assign": return nodes(n.targets).length === 1 ? assign(nodes(n.targets)[0], one(n.value), line) : bad(n, "Assign one variable per line.");
      case "AnnAssign": return n.value ? assign(one(n.target), one(n.value), line) : [];
      case "AugAssign": {
        const op = BIN[one(n.op)._t], t = one(n.target);
        if (!op) return bad(n, "Bitwise operators are not supported.");
        const [s] = assign(t, { _t: "Constant", kind: "int", value: 0 }, line) as Extract<Stmt, { type: "assignment" }>[];
        s.value = { k: "bin", op, l: expr(t), r: expr(one(n.value)) };
        return [s];
      }
      case "Expr": {
        const v = one(n.value);
        if (v._t === "Constant") return [];
        if (v._t === "Call") {
          const name = fnName(v);
          if (name === "print") return [{ type: "output", id: b.id("output"), line, values: plainArgs(v).map(expr) }];
          if (name === "input") return bad(v, "Store the input in a variable: name = input(...).");
          if (name && fnNames.has(name)) return [{ type: "call", id: b.id("call"), line, name, args: plainArgs(v).map(expr) }];
          const arr = arrayCall(v);
          if (arr) return [arr];
          expr(v);
        }
        return bad(n, "This line calculates a value but does not use it.");
      }
      case "If": { const id = b.id("decision"); return [{ type: "if", id, line, condition: expr(one(n.test)), then: block(n.body), else: block(n.orelse) }]; }
      case "While": {
        if (nodes(n.orelse).length) bad(n, "else on a loop is not supported.");
        const id = b.id("while");
        return [{ type: "while", id, line, condition: expr(one(n.test)), body: block(n.body) }];
      }
      case "For": {
        if (nodes(n.orelse).length) bad(n, "else on a loop is not supported.");
        const target = one(n.target), it = one(n.iter), id = b.id("for");
        if (target._t !== "Name") return bad(n, "Use one loop variable.");
        const variable = target.id as string;
        if (it._t === "Call" && fnName(it) === "range") {
          const a = plainArgs(it).map(expr);
          if (a.length < 1 || a.length > 3) return bad(it, "range() needs 1 to 3 values.");
          return [{
            type: "for", id, line, variable, inclusive: false, start: a.length > 1 ? a[0] : { k: "num", v: 0 },
            stop: a.length > 1 ? a[1] : a[0], step: a[2] ?? { k: "num", v: 1 }, body: block(n.body),
          }];
        }
        return [{ type: "forEach", id, line, variable, iterable: expr(it), body: block(n.body) }];
      }
      case "Return": return [{ type: "return", id: b.id("return"), line, ...(n.value ? { value: expr(one(n.value)) } : {}) }];
      case "Break": return [{ type: "break", id: b.id("break"), line }];
      case "Continue": return [{ type: "continue", id: b.id("continue"), line }];
      case "FunctionDef": return bad(n, "Define functions at the top level, not inside other blocks.");
      default: return bad(n);
    }
  };

  const top = nodes(input.ast.body), fnDefs = top.filter((n) => n._t === "FunctionDef");
  const fnNames = new Set(fnDefs.map((f) => f.name as string));
  for (const f of fnDefs)
    b.attempt(() => {
      const a = one(f.args);
      if (nodes(a.defaults).length || a.vararg || a.kwarg || nodes(a.kwonlyargs).length || nodes(f.decorator_list).length)
        bad(f, "Default values, * parameters and decorators are not supported.");
      b.functions.push({ id: b.id("function"), line: f.lineno, name: f.name as string, params: nodes(a.args).map((x) => x.arg as string), body: block(f.body) });
    }, undefined);
  return b.finish(block(top.filter((n) => n._t !== "FunctionDef")));
}
