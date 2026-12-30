export type Value = number | string | boolean | null | Value[];
export class RuntimeProblem extends Error {}

export const LIMITS = { steps: 20_000, list: 10_000, text: 50_000, depth: 100, output: 20_000 };

export const typeName = (v: Value) => (v === null ? "nothing" : Array.isArray(v) ? "array" : typeof v);

/** Neutral display format shared by the console, tests and variable inspector. */
export function display(v: Value, nested = false, budget = { n: 5000 }, depth = 0): string {
  if (Array.isArray(v)) {
    if (depth > 8) return "[...]";
    const parts: string[] = [];
    for (const x of v) { if (--budget.n < 0) { parts.push("..."); break; } parts.push(display(x, true, budget, depth + 1)); }
    return `[${parts.join(", ")}]`;
  }
  if (typeof v === "string") return nested ? `'${v}'` : v;
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(15)));
  return String(v);
}
export const truthy = (v: Value) => (Array.isArray(v) ? v.length > 0 : !!v);

export function equal(a: Value, b: Value, budget = { n: 20_000 }): boolean {
  if (--budget.n < 0) throw new RuntimeProblem("These arrays are too large to compare.");
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => equal(x, b[i], budget));
  return a === b;
}
const num = (v: Value, what: string): number => {
  if (typeof v !== "number") throw new RuntimeProblem(`${what} needs a number, but received ${typeName(v)}${v === null ? "" : ` ${display(v, true).slice(0, 40)}`}.`);
  return v;
};
const finite = (n: number) => { if (!Number.isFinite(n)) throw new RuntimeProblem("The result is too large or is not a real number."); return n; };
const text = (s: string) => { if (s.length > LIMITS.text) throw new RuntimeProblem("This text has become too long."); return s; };
const list = (l: Value[]) => { if (l.length > LIMITS.list) throw new RuntimeProblem("This array has become too long."); return l; };
export const guardList = list;

export function binary(op: string, a: Value, b: Value): Value {
  if (op === "+") {
    if (typeof a === "string" && typeof b === "string") return text(a + b);
    if (Array.isArray(a) && Array.isArray(b)) return list([...a, ...b]);
    if (typeof a === "string" || typeof b === "string")
      throw new RuntimeProblem(`Cannot add ${typeName(a)} and ${typeName(b)}. Convert the number with str(...) or separate the values with a comma in Output.`);
  }
  if (op === "*" && (typeof a === "string" || Array.isArray(a)) && typeof b === "number") {
    const n = Math.max(0, Math.trunc(b));
    if (n * a.length > LIMITS.text) throw new RuntimeProblem("The repeated value is too long.");
    return typeof a === "string" ? a.repeat(n) : list(Array.from({ length: n }, () => a as Value[]).flat());
  }
  const x = num(a, `"${op}"`), y = num(b, `"${op}"`);
  if ((op === "/" || op === "//" || op === "%") && y === 0) throw new RuntimeProblem("Cannot divide by zero.");
  switch (op) {
    case "+": return finite(x + y);
    case "-": return finite(x - y);
    case "*": return finite(x * y);
    case "/": return finite(x / y);
    case "//": return finite(Math.floor(x / y));
    case "%": return finite(x - y * Math.floor(x / y)) === 0 ? 0 : ((x % y) + y) % y;
    default: return finite(x ** y);
  }
}
export function compare(op: string, a: Value, b: Value): boolean {
  if (op === "==") return equal(a, b);
  if (op === "!=") return !equal(a, b);
  if (op === "in") {
    if (typeof b === "string" && typeof a === "string") return b.includes(a);
    if (Array.isArray(b)) return b.some((x) => equal(x, a));
    throw new RuntimeProblem('"in" needs an array or text on its right side.');
  }
  if (typeof a !== typeof b || (typeof a !== "number" && typeof a !== "string"))
    throw new RuntimeProblem(`Cannot compare ${typeName(a)} with ${typeName(b)} using ${op}.`);
  const x = a as number, y = b as number;
  return op === "<" ? x < y : op === "<=" ? x <= y : op === ">" ? x > y : x >= y;
}
export function toNumber(v: Value, integer: boolean): number {
  if (typeof v === "boolean") return v ? 1 : 0;
  const n = typeof v === "string" && v.trim() ? Number(v) : v;
  if (typeof n !== "number" || !Number.isFinite(n)) throw new RuntimeProblem(`Cannot convert ${display(v, true).slice(0, 60)} to a number.`);
  return integer ? Math.trunc(n) : n;
}
export function indexInto(target: Value, i: Value): number {
  if (!Array.isArray(target) && typeof target !== "string") throw new RuntimeProblem(`${typeName(target)} has no positions. Only arrays and text can use [ ].`);
  const n = num(i, "An index");
  if (!Number.isInteger(n)) throw new RuntimeProblem(`An index must be a whole number, not ${n}.`);
  const real = n < 0 ? target.length + n : n;
  if (real < 0 || real >= target.length) throw new RuntimeProblem(`Index ${n} does not exist. This ${typeName(target)} has ${target.length} item(s), numbered from 0.`);
  return real;
}
export function callBuiltin(name: string, a: Value[]): Value {
  const x = a[0];
  const nums = () => {
    const src = a.length === 1 && Array.isArray(x) ? x : a;
    if (!src.length) throw new RuntimeProblem(`${name}() cannot use an empty array.`);
    return src;
  };
  const t = () => { if (typeof x !== "string") throw new RuntimeProblem(`${name}() needs text.`); return x; };
  switch (name) {
    case "len": if (typeof x === "string" || Array.isArray(x)) return x.length; throw new RuntimeProblem("len() needs an array or text.");
    case "int": return toNumber(x, true);
    case "float": return toNumber(x, false);
    case "str": return display(x);
    case "abs": return Math.abs(num(x, "abs()"));
    case "round": {
      const n = num(x, "round()"), d = a[1] === undefined ? 0 : num(a[1], "round()");
      if (!Number.isInteger(d) || d < 0 || d > 15) throw new RuntimeProblem("round() can keep between 0 and 15 decimal places.");
      return a[1] === undefined ? Math.round(n) : Number(n.toFixed(d));
    }
    case "min": case "max": return nums().reduce((m, v) => (compare(name === "min" ? "<" : ">", v, m) ? v : m));
    case "sum": if (!Array.isArray(x)) throw new RuntimeProblem("sum() needs an array."); return finite(x.reduce<number>((s, v) => s + num(v, "sum()"), 0));
    case "sqrt": if (num(x, "sqrt()") < 0) throw new RuntimeProblem("Cannot take the square root of a negative number."); return Math.sqrt(x as number);
    case "floor": return Math.floor(num(x, "floor()"));
    case "ceil": return Math.ceil(num(x, "ceil()"));
    case "upper": return t().toUpperCase();
    case "lower": return t().toLowerCase();
    case "trim": return t().trim();
  }
  throw new RuntimeProblem(`Function "${name}" does not exist.`);
}
