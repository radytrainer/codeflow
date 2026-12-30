import type { BinOp, CmpOp, Expr } from "./types";

/** Parser and printer for the expressions typed into flowchart blocks. Accepts Python and JavaScript spellings. */
type Tok = { t: "num" | "str" | "tpl" | "id" | "op" | "end"; v: string; pos: number; parts?: (string | Expr)[] };

export class ExpressionError extends Error {}

const OPS = ["===", "!==", "**", "//", "==", "!=", "<=", ">=", "&&", "||", "+", "-", "*", "/", "%", "<", ">", "(", ")", "[", "]", ",", "!", "="];
const ESC: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", "0": "\0" };

/** Reads a quoted string starting at `i` (the opening quote). `hole` enables {expr} / ${expr} parts. */
function readString(src: string, i: number, hole: "" | "{" | "${") {
  const quote = src[i++];
  const parts: (string | Expr)[] = [];
  let cur = "";
  while (true) {
    if (i >= src.length) throw new ExpressionError(`Text is missing its closing ${quote}`);
    const c = src[i];
    if (c === quote) { i++; break; }
    if (c === "\\") {
      const n = src[i + 1] ?? "";
      if (n === "u" && /^[0-9a-fA-F]{4}$/.test(src.slice(i + 2, i + 6))) {
        cur += String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16)); i += 6;
      } else { cur += ESC[n] ?? n; i += 2; }
      continue;
    }
    if (hole === "{" && (src.startsWith("{{", i) || src.startsWith("}}", i))) { cur += c; i += 2; continue; }
    if (hole && src.startsWith(hole, i)) {
      let depth = 1, j = i + hole.length, q = "";
      for (; j < src.length && depth; j++) {
        if (q) { if (src[j] === "\\") j++; else if (src[j] === q) q = ""; }
        else if (src[j] === '"' || src[j] === "'") q = src[j];
        else if (src[j] === "{") depth++;
        else if (src[j] === "}") depth--;
      }
      if (depth) throw new ExpressionError("A { in the text is missing its closing }");
      if (cur) parts.push(cur);
      cur = "";
      parts.push(parseExpression(src.slice(i + hole.length, j - 1)));
      i = j;
      continue;
    }
    cur += c; i++;
  }
  if (cur || !parts.length) parts.push(cur);
  return { parts, end: i };
}

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) { i++; continue; }
    const pos = i;
    const isF = /[fF]/.test(c) && (src[i + 1] === '"' || src[i + 1] === "'");
    if (isF || c === "`") {
      const r = readString(src, isF ? i + 1 : i, isF ? "{" : "${");
      out.push({ t: "tpl", v: "", pos, parts: r.parts }); i = r.end; continue;
    }
    if (c === '"' || c === "'") {
      const r = readString(src, i, "");
      out.push({ t: "str", v: r.parts.join(""), pos }); i = r.end; continue;
    }
    if (c === "“" || c === "”") throw new ExpressionError('Use straight quotes " " instead of curly quotes');
    const num = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i));
    if (num) {
      i += num[0].length;
      if (/[A-Za-z_]/.test(src[i] ?? "")) throw new ExpressionError(`"${num[0]}${src[i]}" is not a valid number or name`);
      out.push({ t: "num", v: num[0], pos }); continue;
    }
    const id = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i));
    if (id) { out.push({ t: "id", v: id[0], pos }); i += id[0].length; continue; }
    const op = OPS.find((o) => src.startsWith(o, i));
    if (!op) throw new ExpressionError(`"${c}" is not allowed here`);
    out.push({ t: "op", v: op, pos }); i += op.length;
  }
  out.push({ t: "end", v: "", pos: src.length });
  return out;
}

class P {
  private i = 0;
  private depth = 0;
  constructor(private toks: Tok[]) {}
  get cur() { return this.toks[this.i]; }
  is(...v: string[]) { return (this.cur.t === "op" || this.cur.t === "id") && v.includes(this.cur.v); }
  eat(...v: string[]) { if (this.is(...v)) { return this.toks[this.i++].v; } return null; }
  need(v: string) { if (!this.eat(v)) throw new ExpressionError(`Expected "${v}" ${this.where()}`); }
  where() { return this.cur.t === "end" ? "at the end" : `before "${this.cur.v || "text"}"`; }

  expr(): Expr {
    if (++this.depth > 60) throw new ExpressionError("This expression is nested too deeply");
    const e = this.or();
    this.depth--;
    return e;
  }
  or(): Expr { let l = this.and(); while (this.eat("or", "||")) l = { k: "logic", op: "or", l, r: this.and() }; return l; }
  and(): Expr { let l = this.not(); while (this.eat("and", "&&")) l = { k: "logic", op: "and", l, r: this.not() }; return l; }
  not(): Expr { if (this.eat("not")) return { k: "not", e: this.not() }; return this.cmp(); }
  cmp(): Expr {
    const first = this.add();
    let result: Expr | null = null, left = first;
    while (true) {
      let op = this.eat("===", "!==", "==", "!=", "<=", ">=", "<", ">", "in");
      let negate = false;
      if (!op && this.is("not") && this.toks[this.i + 1]?.v === "in") { this.i += 2; op = "in"; negate = true; }
      if (!op) break;
      const right = this.add();
      let c: Expr = { k: "cmp", op: (op === "===" ? "==" : op === "!==" ? "!=" : op) as CmpOp, l: left, r: right };
      if (negate) c = { k: "not", e: c };
      result = result ? { k: "logic", op: "and", l: result, r: c } : c;
      left = right;
    }
    if (this.is("=")) throw new ExpressionError("Use == to compare two values (a single = stores a value)");
    return result ?? first;
  }
  add(): Expr { let l = this.mul(), op; while ((op = this.eat("+", "-"))) l = { k: "bin", op: op as BinOp, l, r: this.mul() }; return l; }
  mul(): Expr { let l = this.unary(), op; while ((op = this.eat("*", "//", "/", "%"))) l = { k: "bin", op: op as BinOp, l, r: this.unary() }; return l; }
  unary(): Expr {
    if (this.eat("-")) return neg(this.unary());
    if (this.eat("+")) return this.unary();
    if (this.eat("!")) return { k: "not", e: this.unary() };
    return this.pow();
  }
  pow(): Expr { const l = this.postfix(); return this.eat("**") ? { k: "bin", op: "**", l, r: this.unary() } : l; }
  postfix(): Expr {
    let e = this.atom();
    while (this.eat("[")) { const index = this.expr(); this.need("]"); e = { k: "index", obj: e, index }; }
    return e;
  }
  list(close: string): Expr[] {
    const items: Expr[] = [];
    if (this.eat(close)) return items;
    do { if (this.is(close)) break; items.push(this.expr()); } while (this.eat(","));
    this.need(close);
    return items;
  }
  atom(): Expr {
    const t = this.cur;
    if (t.t === "num") { this.i++; return { k: "num", v: Number(t.v), ...(/[.eE]/.test(t.v) ? { float: true } : {}) }; }
    if (t.t === "str") { this.i++; return { k: "str", v: t.v }; }
    if (t.t === "tpl") { this.i++; return tpl(t.parts!); }
    if (this.eat("(")) { const e = this.expr(); this.need(")"); return e; }
    if (this.eat("[")) return { k: "list", items: this.list("]") };
    if (t.t === "id") {
      if (["and", "or", "in"].includes(t.v)) throw new ExpressionError(`Something is missing before "${t.v}"`);
      this.i++;
      if (t.v === "true" || t.v === "True") return { k: "bool", v: true };
      if (t.v === "false" || t.v === "False") return { k: "bool", v: false };
      if (t.v === "null" || t.v === "None") return { k: "null" };
      if (this.eat("(")) return { k: "call", name: t.v, args: this.list(")") };
      return { k: "var", name: t.v };
    }
    throw new ExpressionError(t.t === "end" ? "The expression is not finished" : `Unexpected "${t.v}"`);
  }
  done() { if (this.cur.t !== "end") throw new ExpressionError(`Unexpected ${this.cur.v ? `"${this.cur.v}"` : "text"}. Is an operator or comma missing?`); }
}

export const neg = (e: Expr): Expr => (e.k === "num" ? { ...e, v: -e.v } : { k: "neg", e });
export function tpl(parts: (string | Expr)[]): Expr {
  const out: (string | Expr)[] = [];
  for (const p of parts) {
    if (typeof p === "string" && typeof out.at(-1) === "string") out[out.length - 1] += p;
    else if (typeof p !== "string" && p.k === "tpl") out.push(...p.parts);
    else if (p !== "") out.push(p);
  }
  if (out.every((p) => typeof p === "string")) return { k: "str", v: out.join("") };
  return { k: "tpl", parts: out };
}

export function parseExpression(src: string): Expr {
  if (!src.trim()) throw new ExpressionError("Enter an expression");
  if (src.length > 2000) throw new ExpressionError("This expression is too long");
  const p = new P(tokenize(src));
  const e = p.expr();
  p.done();
  return e;
}
export function parseExpressionList(src: string): Expr[] {
  if (!src.trim()) return [];
  if (src.length > 4000) throw new ExpressionError("This expression is too long");
  const p = new P(tokenize(src));
  const out = [p.expr()];
  while (p.eat(",")) out.push(p.expr());
  p.done();
  return out;
}

/* ---------- Printing ---------- */
export type Dialect = "text" | "python" | "javascript";
type PrintCtx = { d: Dialect; intVars?: (e: Expr) => boolean; q?: string };

/** "ab" * 3 and [0] * 5 need different code in JavaScript. */
function repeatOf(e: Extract<Expr, { k: "bin" }>) {
  if (e.op !== "*") return null;
  const ok = (x: Expr) => x.k === "str" || (x.k === "list" && x.items.length === 1);
  return ok(e.l) ? { what: e.l, times: e.r } : ok(e.r) ? { what: e.r, times: e.l } : null;
}
const isConcat = (e: Extract<Expr, { k: "bin" }>): boolean =>
  e.op === "+" && [e.l, e.r].some((x) => x.k === "list" || (x.k === "bin" && isConcat(x)));

function prec(e: Expr, d: Dialect): number {
  const js = d === "javascript";
  switch (e.k) {
    case "logic": return e.op === "or" ? 1 : 2;
    case "not": return js ? 7 : 3;
    case "cmp": return js && e.op === "in" ? 9 : 4;
    case "bin": if (js && (repeatOf(e) || isConcat(e))) return 10; return e.op === "**" ? 8 : e.op === "//" && js ? 9 : e.op === "+" || e.op === "-" ? 5 : 6;
    case "neg": return 7;
    case "num": return e.v < 0 ? 7 : 10;
    default: return 10;
  }
}
const quote = (s: string, q = '"') => {
  const j = JSON.stringify(s);
  return q === '"' ? j : `'${j.slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`;
};

export function printExpr(e: Expr, ctx: PrintCtx | Dialect = "text"): string {
  const c: PrintCtx = typeof ctx === "string" ? { d: ctx } : ctx;
  const js = c.d === "javascript", py = c.d === "python";
  const p = (x: Expr, min = 0): string => { const s = printExpr(x, c); return prec(x, c.d) < min ? `(${s})` : s; };
  const intArg = (x: Expr) => (py && c.intVars && !c.intVars(x) ? `int(${p(x)})` : p(x));
  switch (e.k) {
    case "num": return e.float && Number.isInteger(e.v) && !js && !String(e.v).includes("e") ? e.v.toFixed(1) : String(e.v);
    case "str": return quote(e.v, c.q);
    case "bool": return py ? (e.v ? "True" : "False") : String(e.v);
    case "null": return py ? "None" : "null";
    case "var": return e.name;
    case "list": return `[${e.items.map((x) => p(x)).join(", ")}]`;
    case "index":
      if (js && e.index.k === "num" && e.index.v < 0) return `${p(e.obj, 9)}[${p(e.obj, 9)}.length - ${-e.index.v}]`;
      return `${p(e.obj, 9)}[${intArg(e.index)}]`;
    case "bin": {
      if (js && e.op === "//") return `Math.floor(${p(e.l, 6)} / ${p(e.r, 7)})`;
      if (js) {
        const rep = repeatOf(e);
        if (rep?.what.k === "str") return `${p(rep.what)}.repeat(${p(rep.times)})`;
        if (rep?.what.k === "list") return `Array(${p(rep.times)}).fill(${p(rep.what.items[0])})`;
        if (isConcat(e)) return `[...${p(e.l, 9)}, ...${p(e.r, 9)}]`;
      }
      if (e.op === "**") return `${p(e.l, 9)} ** ${p(e.r, 8)}`;
      const n = e.op === "+" || e.op === "-" ? 5 : 6;
      return `${p(e.l, n)} ${e.op} ${p(e.r, n + 1)}`;
    }
    case "cmp":
      if (js && e.op === "in") return `${p(e.r, 9)}.includes(${p(e.l)})`;
      return `${p(e.l, 5)} ${js && e.op === "==" ? "===" : js && e.op === "!=" ? "!==" : e.op} ${p(e.r, 5)}`;
    case "logic": {
      const n = e.op === "or" ? 1 : 2;
      return `${p(e.l, n)} ${js ? (e.op === "or" ? "||" : "&&") : e.op} ${p(e.r, n + 1)}`;
    }
    case "not":
      if (!js && e.e.k === "cmp" && e.e.op === "in") return `(${p(e.e.l, 5)} not in ${p(e.e.r, 5)})`;
      return js ? `!${p(e.e, 7)}` : `not ${p(e.e, 3)}`;
    case "neg": return `-${p(e.e, js && e.e.k === "bin" && e.e.op === "**" ? 9 : 8)}`;
    case "tpl": {
      if (js) return "`" + e.parts.map((x) => (typeof x === "string" ? x.replace(/\\/g, "\\\\").replace(/`/g, "\\`").replace(/\$\{/g, "\\${").replace(/\n/g, "\\n") : `\${${printExpr(x, c)}}`)).join("") + "`";
      return 'f"' + e.parts.map((x) => (typeof x === "string" ? quote(x).slice(1, -1).replace(/[{}]/g, "$&$&") : `{${printExpr(x, { ...c, q: "'" })}}`)).join("") + '"';
    }
    case "call": return printCall(e.name, e.args, c, p);
  }
}

function printCall(name: string, args: Expr[], c: PrintCtx, p: (e: Expr, min?: number) => string): string {
  const list = args.map((a) => p(a)).join(", ");
  const [a, b] = args;
  if (c.d === "python") {
    if (["sqrt", "floor", "ceil"].includes(name)) return `math.${name}(${list})`;
    if (["upper", "lower", "trim"].includes(name)) return `${p(a, 10)}.${name === "trim" ? "strip" : name}()`;
  }
  if (c.d === "javascript") {
    switch (name) {
      case "len": return `${p(a, 10)}.length`;
      case "int": return `Math.trunc(Number(${p(a)}))`;
      case "float": return `Number(${p(a)})`;
      case "str": return `String(${p(a)})`;
      case "round": return b ? `Number((${p(a)}).toFixed(${p(b)}))` : `Math.round(${p(a)})`;
      case "abs": case "sqrt": case "floor": case "ceil": return `Math.${name}(${p(a)})`;
      case "min": case "max": return `Math.${name}(${args.length === 1 ? "..." : ""}${list})`;
      case "sum": return `${p(a, 10)}.reduce((a, b) => a + b, 0)`;
      case "upper": return `${p(a, 10)}.toUpperCase()`;
      case "lower": return `${p(a, 10)}.toLowerCase()`;
      case "trim": return `${p(a, 10)}.trim()`;
    }
  }
  return `${name}(${list})`;
}
