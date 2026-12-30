import { parse, type ParserOptions } from "@babel/parser";
import type * as t from "@babel/types";
import { neg, tpl } from "../ir/expression";
import type { BinOp, CmpOp, Expr, InputStmt, Stmt } from "../ir/types";
import { exprVars, mutatedIn } from "../ir/walk";
import { Builder, MAX_SOURCE, type ParseResult, Unsupported } from "./common";

const OPTIONS: ParserOptions = { sourceType: "script", errorRecovery: false };
const CMP: Record<string, CmpOp> = { "===": "==", "==": "==", "!==": "!=", "!=": "!=", "<": "<", "<=": "<=", ">": ">", ">=": ">=" };
const NAMES: Record<string, string> = {
  ObjectExpression: "Objects", ConditionalExpression: "One-line conditions (a ? b : c)", ClassDeclaration: "Classes", TryStatement: "try / catch",
  SwitchStatement: "switch", DoWhileStatement: "do...while", ForInStatement: "for...in", ThrowStatement: "throw", NewExpression: "new", AwaitExpression: "await",
};


/** Parses JavaScript with Babel and converts the supported subset to IR. */
export function javascriptToProgram(source: string): ParseResult {
  if (source.length > MAX_SOURCE) return { program: null, issues: [{ severity: "error", message: "This program is too long." }] };
  let file: ReturnType<typeof parse>;
  try { file = parse(source, OPTIONS); } catch (e) {
    const x = e as { message: string; loc?: { line: number; column: number } };
    return { program: null, issues: [{ severity: "error", message: `Syntax error: ${x.message.replace(/\s*\(\d+:\d+\)$/, "")}`, line: x.loc?.line, column: (x.loc?.column ?? 0) + 1 }] };
  }
  const b = new Builder();
  type N = t.Node;
  const lineOf = (n: N) => n.loc?.start.line;
  const bad = (n: N, msg?: string): never => { throw new Unsupported(msg ?? `${NAMES[n.type] ?? `"${n.type}"`} cannot be converted to a flowchart yet.`, lineOf(n), (n.loc?.start.column ?? 0) + 1); };
  /** Block scopes of the current function, used to reject shadowing the IR cannot represent. */
  let scopes: Set<string>[] = [new Set()];
  const declare = (n: N, name: string) => {
    if (scopes.some((s) => s.has(name))) bad(n, `"${name}" is declared twice in overlapping blocks. Use a different name.`);
    scopes.at(-1)!.add(name);
  };
  const inScope = <T,>(fn: () => T): T => { scopes.push(new Set()); try { return fn(); } finally { scopes.pop(); } };

  const args = (n: t.CallExpression) => n.arguments.map((a) => (a.type === "SpreadElement" || a.type === "ArgumentPlaceholder" ? bad(a, "The ... spread is only supported in Math.max and Math.min.") : (a as t.Expression)));
  const callee = (n: t.CallExpression): { obj: t.Expression | null; name: string } | null => {
    if (n.callee.type === "Identifier") return { obj: null, name: n.callee.name };
    if (n.callee.type === "MemberExpression" && !n.callee.computed && n.callee.property.type === "Identifier") return { obj: n.callee.object as t.Expression, name: n.callee.property.name };
    return null;
  };
  const isId = (n: N | null | undefined, name: string) => n?.type === "Identifier" && n.name === name;
  const text = (n: N) => source.slice(n.start!, n.end!).replace(/[\s()]/g, "");
  const stringish = (e: Expr): boolean => e.k === "str" || e.k === "tpl" || (e.k === "bin" && e.op === "+" && (stringish(e.l) || stringish(e.r))) || (e.k === "call" && ["str", "upper", "lower", "trim"].includes(e.name));

  const expr = (n: N): Expr => {
    switch (n.type) {
      case "NumericLiteral": return { k: "num", v: n.value };
      case "StringLiteral": return { k: "str", v: n.value };
      case "BooleanLiteral": return { k: "bool", v: n.value };
      case "NullLiteral": return { k: "null" };
      case "Identifier": return n.name === "undefined" ? { k: "null" } : { k: "var", name: n.name };
      case "ParenthesizedExpression": return expr(n.expression);
      case "TemplateLiteral": return tpl(n.quasis.flatMap((q, i) => [q.value.cooked ?? "", ...(n.expressions[i] ? [expr(n.expressions[i])] : [])]));
      case "ArrayExpression": return { k: "list", items: n.elements.map((x) => (!x || x.type === "SpreadElement" ? bad(n, "Empty items and ... are not supported in arrays.") : expr(x))) };
      case "UnaryExpression":
        if (n.operator === "!") return { k: "not", e: expr(n.argument) };
        if (n.operator === "-") return neg(expr(n.argument));
        if (n.operator === "+") return { k: "call", name: "float", args: [expr(n.argument)] };
        return bad(n, `The operator ${n.operator} is not supported.`);
      case "LogicalExpression":
        if (n.operator === "??") return bad(n, "The operator ?? is not supported.");
        return { k: "logic", op: n.operator === "&&" ? "and" : "or", l: expr(n.left), r: expr(n.right) };
      case "BinaryExpression": {
        const l = expr(n.left), r = expr(n.right);
        if (CMP[n.operator]) return { k: "cmp", op: CMP[n.operator], l, r };
        // JavaScript turns numbers into text when adding them to text. A template keeps that meaning in every language.
        if (n.operator === "+" && (stringish(l) || stringish(r))) return tpl([l, r].map((x) => (x.k === "str" ? x.v : x)));
        if (["+", "-", "*", "/", "%", "**"].includes(n.operator)) return { k: "bin", op: n.operator as BinOp, l, r };
        return bad(n, `The operator ${n.operator} is not supported.`);
      }
      case "MemberExpression":
        if (n.computed) {
          const obj = expr(n.object), p = n.property;
          if (p.type === "BinaryExpression" && p.operator === "-" && p.right.type === "NumericLiteral" && text(p.left) === `${text(n.object)}.length`)
            return { k: "index", obj, index: { k: "num", v: -p.right.value } };
          return { k: "index", obj, index: expr(p) };
        }
        if (isId(n.property, "length")) return { k: "call", name: "len", args: [expr(n.object)] };
        return bad(n, `The property .${(n.property as t.Identifier).name} is not supported.`);
      case "CallExpression": return call(n);
      case "AssignmentExpression": case "UpdateExpression": return bad(n, "Change variables on their own line, not inside another expression.");
      default: return bad(n);
    }
  };
  const call = (n: t.CallExpression): Expr => {
    const c = callee(n);
    if (!c) return bad(n, "This kind of function call is not supported.");
    const { obj, name } = c;
    if (isId(obj, "Math")) {
      const a0 = n.arguments[0];
      if ((name === "max" || name === "min") && n.arguments.length === 1 && a0.type === "SpreadElement") return { k: "call", name, args: [expr(a0.argument)] };
      const a = args(n);
      if (name === "floor" && a[0]?.type === "BinaryExpression" && a[0].operator === "/") return { k: "bin", op: "//", l: expr(a[0].left), r: expr(a[0].right) };
      if (name === "pow" && a.length === 2) return { k: "bin", op: "**", l: expr(a[0]), r: expr(a[1]) };
      if (name === "trunc") {
        const x = expr(a[0]);
        return { k: "call", name: "int", args: [x.k === "call" && x.name === "float" ? x.args[0] : x] };
      }
      if (["max", "min", "abs", "sqrt", "floor", "ceil", "round"].includes(name)) return { k: "call", name, args: a.map(expr) };
      return bad(n, name === "random" ? "Math.random is not supported because tests need the same result every time." : `Math.${name} is not supported.`);
    }
    if (obj) {
      if (name === "reduce") {
        if (/^\(?a,b\)?=>a\+b,0$|^a,b=>a\+b,0$/.test(n.arguments.map(text).join(","))) return { k: "call", name: "sum", args: [expr(obj)] };
        return bad(n, "Only reduce((a, b) => a + b, 0) is supported. Use a loop for other calculations.");
      }
      const a = args(n), m = ({ toUpperCase: "upper", toLowerCase: "lower", trim: "trim", toString: "str" } as Record<string, string>)[name];
      if (m && !a.length) return { k: "call", name: m, args: [expr(obj)] };
      if (name === "includes" && a.length === 1) return { k: "cmp", op: "in", l: expr(a[0]), r: expr(obj) };
      if (name === "repeat" && a.length === 1) return { k: "bin", op: "*", l: expr(obj), r: expr(a[0]) };
      if (name === "toFixed" && a.length <= 1) return bad(n, "toFixed() creates text. Use Number(value.toFixed(2)) to round a number.");
      if (["push", "pop", "shift", "splice", "sort", "reverse"].includes(name)) return bad(n, `Put .${name}() on its own line so it becomes one block.`);
      return bad(n, `The method .${name}() is not supported in flowcharts.`);
    }
    const a = args(n);
    if (name === "prompt") return bad(n, "Use prompt() on its own line: const name = prompt(...).");
    if (name === "Number" && a[0]?.type === "CallExpression" && callee(a[0])?.name === "toFixed" && callee(a[0])!.obj)
      return { k: "call", name: "round", args: [expr(callee(a[0])!.obj!), ...(args(a[0])[0] ? [expr(args(a[0])[0])] : [])] };
    if (name === "Number" || name === "parseFloat") return { k: "call", name: "float", args: a.map(expr) };
    if (name === "parseInt") return { k: "call", name: "int", args: [expr(a[0] ?? bad(n, "parseInt needs a value."))] };
    if (name === "String") return { k: "call", name: "str", args: a.map(expr) };
    if (!fnNames.has(name)) return bad(n, `Function "${name}" is not defined or is not supported in flowcharts.`);
    return { k: "call", name, args: a.map(expr) };
  };
  const asInput = (n: N): Pick<InputStmt, "inputType" | "prompt"> | null => {
    if (n.type === "UnaryExpression" && n.operator === "+") { const i = asInput(n.argument); return i && { ...i, inputType: "number" }; }
    if (n.type !== "CallExpression") return null;
    const c = callee(n);
    if (c?.obj || !c) return null;
    if (c.name === "prompt") return { inputType: "text", ...(n.arguments[0] ? { prompt: expr(n.arguments[0]) } : {}) };
    if (["Number", "parseFloat", "parseInt"].includes(c.name) && n.arguments[0]) { const i = asInput(n.arguments[0]); return i && { ...i, inputType: c.name === "parseInt" ? "integer" : "number" }; }
    return null;
  };
  const arrayCall = (n: N, assignTo?: string): Stmt | null => {
    let node = n, first = false;
    if (n.type === "MemberExpression" && n.computed && n.property.type === "NumericLiteral" && n.property.value === 0) { node = n.object; first = true; }
    if (node.type !== "CallExpression") return null;
    const c = callee(node);
    if (!c?.obj || !["push", "pop", "shift", "splice", "sort", "reverse"].includes(c.name)) return null;
    if (first && c.name !== "splice") return null;
    if (c.obj.type !== "Identifier") return bad(n, `.${c.name}() must be used on a named array.`);
    const a = args(node), base = { type: "arrayOp" as const, id: b.id("array"), line: lineOf(n), array: c.obj.name }, to = assignTo ? { assignTo } : {};
    if (c.name === "push" && a.length === 1 && !assignTo) return { ...base, op: "append", value: expr(a[0]) };
    if (c.name === "pop" && !a.length) return { ...base, op: "pop", ...to };
    if (c.name === "shift" && !a.length) return { ...base, op: "pop", index: { k: "num", v: 0 }, ...to };
    if (c.name === "reverse" && !assignTo) return { ...base, op: "reverse" };
    if (c.name === "sort" && !assignTo) {
      if (a.length && /^a,b=>(a-b|a>b\?1:a<b\?-1:0)$/.test(text(a[0]))) return { ...base, op: "sort" };
      return bad(n, "Use .sort((a, b) => a - b). Without it JavaScript sorts numbers as text.");
    }
    if (c.name === "splice" && a.length === 3 && a[1].type === "NumericLiteral" && a[1].value === 0 && !assignTo) return { ...base, op: "insert", index: expr(a[0]), value: expr(a[2]) };
    if (c.name === "splice" && a.length === 2 && a[1].type === "NumericLiteral" && a[1].value === 1 && first === !!assignTo) {
      const ic = a[0].type === "CallExpression" ? callee(a[0]) : null;
      if (ic?.name === "indexOf" && isId(ic.obj, c.obj.name) && !assignTo) return { ...base, op: "remove", value: expr(args(a[0] as t.CallExpression)[0]) };
      return { ...base, op: "pop", index: expr(a[0]), ...to };
    }
    return bad(n, `This use of .${c.name}() is not supported.`);
  };
  const store = (variable: string, value: N, line?: number): Stmt => {
    const inp = asInput(value);
    if (inp) return { type: "input", id: b.id("input"), line, variable, ...inp };
    const arr = arrayCall(value, variable);
    if (arr) return arr;
    if (value.type === "CallExpression") {
      const c = callee(value);
      if (c && !c.obj && fnNames.has(c.name)) return { type: "call", id: b.id("call"), line, name: c.name, args: args(value).map(expr), assignTo: variable };
    }
    return { type: "assignment", id: b.id("process"), line, variable, value: expr(value) };
  };
  const checkLocal = (n: N, name: string) => {
    if (!scopes.some((s) => s.has(name)))
      bad(n, inFunction ? `"${name}" belongs to the main program. Pass it as a parameter and return the new value instead.` : `Declare "${name}" with let or const before changing it.`);
  };
  const assignExpr = (n: N): Stmt => {
    const line = lineOf(n);
    if (n.type === "UpdateExpression") {
      if (n.argument.type !== "Identifier" && n.argument.type !== "MemberExpression") return bad(n);
      return write(n.argument, { k: "bin", op: n.operator === "++" ? "+" : "-", l: expr(n.argument), r: { k: "num", v: 1 } }, line);
    }
    const a = n as t.AssignmentExpression;
    if (a.operator === "=") {
      if (a.left.type === "Identifier") { checkLocal(a, a.left.name); return store(a.left.name, a.right, line); }
      return write(a.left, expr(a.right), line);
    }
    const op = a.operator.slice(0, -1);
    if (!["+", "-", "*", "/", "%", "**"].includes(op)) return bad(a, `The operator ${a.operator} is not supported.`);
    const l = expr(a.left), r = expr(a.right);
    return write(a.left, op === "+" && (stringish(l) || stringish(r)) ? tpl([l, r].map((x) => (x.k === "str" ? x.v : x))) : { k: "bin", op: op as BinOp, l, r }, line);
  };
  const write = (target: N, value: Expr, line?: number): Stmt => {
    if (target.type === "Identifier") { checkLocal(target, target.name); return { type: "assignment", id: b.id("process"), line, variable: target.name, value }; }
    const indices: Expr[] = [];
    let e = expr(target);
    if (target.type !== "MemberExpression" || e.k !== "index") return bad(target, "Only variables and array items can be changed.");
    while (e.k === "index") { indices.unshift(e.index); e = e.obj; }
    if (e.k !== "var") return bad(target, "Only named arrays can be changed.");
    return { type: "assignment", id: b.id("process"), line, variable: e.name, indices, value };
  };

  const block = (n: N | null | undefined): Stmt[] => {
    if (!n) return [];
    const list = n.type === "BlockStatement" ? n.body : [n as t.Statement];
    return inScope(() => list.flatMap((s) => b.attempt(() => stmt(s), [])));
  };
  const forLoop = (n: t.ForStatement): Stmt => {
    const help = "Use the form for (let i = 0; i < 10; i++), or a while loop.";
    const id = b.id("for"), { init, test, update } = n;
    let variable = "", start: Expr;
    if (init?.type === "VariableDeclaration" && init.declarations.length === 1 && init.declarations[0].id.type === "Identifier" && init.declarations[0].init) {
      variable = init.declarations[0].id.name; declare(init, variable); start = expr(init.declarations[0].init);
    } else return bad(n, help);
    if (test?.type !== "BinaryExpression" || !isId(test.left, variable) || !["<", "<=", ">", ">="].includes(test.operator)) return bad(n, help);
    let step: Expr | null = null;
    if (update?.type === "UpdateExpression" && isId(update.argument, variable)) step = { k: "num", v: update.operator === "++" ? 1 : -1 };
    else if (update?.type === "AssignmentExpression" && isId(update.left, variable)) {
      if (update.operator === "+=") step = expr(update.right);
      else if (update.operator === "-=") step = neg(expr(update.right));
      else if (update.operator === "=" && update.right.type === "BinaryExpression" && isId(update.right.left, variable) && (update.right.operator === "+" || update.right.operator === "-"))
        step = update.right.operator === "+" ? expr(update.right.right) : neg(expr(update.right.right));
    }
    if (!step) return bad(n, help);
    const up = test.operator[0] === "<";
    if (step.k !== "num" || step.v === 0 || step.v > 0 !== up) return bad(n, "The loop must count towards its limit by a fixed number.");
    const stop = expr(test.right), body = block(n.body), changed = mutatedIn(body);
    if (changed.has(variable)) return bad(n, `Do not change "${variable}" inside this for loop. Use a while loop instead.`);
    if ([...exprVars(stop)].some((v) => changed.has(v) || v === variable)) return bad(n, "The limit of this loop changes while it runs. Use a while loop instead.");
    return { type: "for", id, line: lineOf(n), variable, start, stop, step, inclusive: test.operator.length === 2, body };
  };
  const stmt = (n: t.Statement): Stmt[] => {
    const line = lineOf(n);
    switch (n.type) {
      case "EmptyStatement": return [];
      case "BlockStatement": return block(n);
      case "VariableDeclaration":
        return n.declarations.flatMap((d) => {
          if (d.id.type !== "Identifier") return bad(d, "Declare one variable at a time.");
          if (n.kind === "var") bad(n, "Use let or const instead of var.");
          declare(d, d.id.name);
          return d.init ? [store(d.id.name, d.init, line)] : [];
        });
      case "ExpressionStatement": {
        const e = n.expression;
        if (e.type === "AssignmentExpression" || e.type === "UpdateExpression") return [assignExpr(e)];
        if (e.type === "CallExpression") {
          const c = callee(e);
          if (isId(c?.obj, "console")) return c!.name === "log" ? [{ type: "output", id: b.id("output"), line, values: args(e).map(expr) }] : bad(e, "Only console.log is supported.");
          if (c && !c.obj && fnNames.has(c.name)) return [{ type: "call", id: b.id("call"), line, name: c.name, args: args(e).map(expr) }];
          const arr = arrayCall(e);
          if (arr) return [arr];
          if (c?.name === "prompt") return bad(e, "Store the input in a variable: const name = prompt(...).");
          expr(e);
        }
        return bad(n, "This line calculates a value but does not use it.");
      }
      case "IfStatement": { const id = b.id("decision"); return [{ type: "if", id, line, condition: expr(n.test), then: block(n.consequent), else: block(n.alternate) }]; }
      case "WhileStatement": { const id = b.id("while"); return [{ type: "while", id, line, condition: expr(n.test), body: block(n.body) }]; }
      case "ForStatement": return [inScope(() => forLoop(n))];
      case "ForOfStatement": return [inScope(() => {
        const id = b.id("for");
        let variable: string;
        if (n.left.type === "VariableDeclaration" && n.left.declarations[0].id.type === "Identifier") { variable = n.left.declarations[0].id.name; declare(n, variable); }
        else if (n.left.type === "Identifier") { variable = n.left.name; checkLocal(n, variable); }
        else return bad(n, "Use one loop variable.");
        return { type: "forEach", id, line, variable, iterable: expr(n.right), body: block(n.body) } as Stmt;
      })];
      case "ReturnStatement": return [{ type: "return", id: b.id("return"), line, ...(n.argument ? { value: expr(n.argument) } : {}) }];
      case "BreakStatement": return n.label ? bad(n, "Labels are not supported.") : [{ type: "break", id: b.id("break"), line }];
      case "ContinueStatement": return n.label ? bad(n, "Labels are not supported.") : [{ type: "continue", id: b.id("continue"), line }];
      case "FunctionDeclaration": return bad(n, "Define functions at the top level, not inside other blocks.");
      default: return bad(n);
    }
  };

  type Fn = { name: string; node: t.FunctionDeclaration | t.ArrowFunctionExpression | t.FunctionExpression };
  const asFunction = (s: t.Statement): Fn | null => {
    if (s.type === "FunctionDeclaration") return { name: s.id!.name, node: s };
    if (s.type === "VariableDeclaration" && s.declarations.length === 1) {
      const d = s.declarations[0];
      if (d.id.type === "Identifier" && (d.init?.type === "ArrowFunctionExpression" || d.init?.type === "FunctionExpression")) return { name: d.id.name, node: d.init };
    }
    return null;
  };
  const top = file.program.body, fns = top.map(asFunction).filter((f): f is Fn => !!f);
  const fnNames = new Set(fns.map((f) => f.name));
  let inFunction = true;
  for (const f of fns)
    b.attempt(() => {
      if (f.node.async || f.node.generator) bad(f.node, "Async and generator functions are not supported.");
      const params = f.node.params.map((p) => (p.type === "Identifier" ? p.name : bad(p, "Default values and ... parameters are not supported.")));
      scopes = [new Set(params)];
      const id = b.id("function"), fb = f.node.body;
      const body: Stmt[] = fb.type === "BlockStatement" ? fb.body.flatMap((s) => b.attempt(() => stmt(s), [])) : [{ type: "return", id: b.id("return"), line: lineOf(fb), value: expr(fb) }];
      b.functions.push({ id, line: lineOf(f.node), name: f.name, params, body });
    }, undefined);
  inFunction = false;
  scopes = [new Set()];
  return b.finish(top.filter((s) => !asFunction(s)).flatMap((s) => b.attempt(() => stmt(s), [])));
}
