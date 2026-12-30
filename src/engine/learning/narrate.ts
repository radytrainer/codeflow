import { printExpr } from "../ir/expression";
import type { Expr, Program, Stmt } from "../ir/types";
import { blocksOf } from "../ir/walk";
import type { ExecEvent, InputRequest, Vars } from "../interpreters/interpreter";
import type { Value } from "../interpreters/values";
import { explainStatement } from "./explain";

export interface StoryVar { name: string; value: string; /** Value before this step, when it was different. */ old?: string; changed: boolean }
/** What one executed step did, in words and with the values that were really used. */
export interface Story { step: number; nodeId: string; kind: ExecEvent["kind"] | "waiting"; title: string; working?: string; answer?: "TRUE" | "FALSE"; text: string; output?: string; scope: string; vars: StoryVar[] }

const literal = (v: Value): Expr => (v === null ? { k: "null" } : Array.isArray(v) ? { k: "list", items: v.map(literal) } : typeof v === "string" ? { k: "str", v } : typeof v === "boolean" ? { k: "bool", v } : { k: "num", v });
const cut = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 3)}...` : s);
const show = (v: Value) => cut(printExpr(literal(v)));
/** The same expression with the current values in place of the variable names. */
function fill(e: Expr, get: (name: string) => Value | undefined): Expr {
  const f = (x: Expr) => fill(x, get);
  switch (e.k) {
    case "var": { const v = get(e.name); return v === undefined ? e : literal(v); }
    case "list": return { ...e, items: e.items.map(f) };
    case "index": return { ...e, obj: f(e.obj), index: f(e.index) };
    case "bin": case "cmp": case "logic": return { ...e, l: f(e.l), r: f(e.r) };
    case "not": case "neg": return { ...e, e: f(e.e) };
    case "call": return { ...e, args: e.args.map(f) };
    case "tpl": return { ...e, parts: e.parts.map((p) => (typeof p === "string" ? p : f(p))) };
    default: return e;
  }
}
export function statementsById(p: Program): Map<string, Stmt> {
  const out = new Map<string, Stmt>(), visit = (list: Stmt[]) => list.forEach((s) => { out.set(s.id, s); blocksOf(s).forEach(visit); });
  p.functions.forEach((f) => visit(f.body)); visit(p.body);
  return out;
}
/** Variables of the same call before event `i`. Steps inside other calls are skipped, and a new call starts empty. */
function before(events: ExecEvent[], i: number): Vars {
  const depth = events[i].depth;
  if (events[i].kind === "call") return {};
  for (let n = i - 1; n >= 0; n--) { if (events[n].depth === depth) return events[n].vars; if (events[n].depth < depth) return {}; }
  return {};
}
const listVars = (now: Vars, old: Vars): StoryVar[] => Object.entries(now).map(([name, v]) => {
  const value = show(v), was = name in old ? show(old[name]) : undefined, changed = !(name in old) || JSON.stringify(old[name]) !== JSON.stringify(v);
  return { name, value, changed, ...(changed && was !== undefined ? { old: was } : {}) };
});

export function narrate(statements: Map<string, Stmt>, events: ExecEvent[], i: number, request?: InputRequest | null): Story | null {
  const e = events[i];
  if (!e) return null;
  if (request) {
    const s = statements.get(request.nodeId);
    return { step: i + 2, nodeId: request.nodeId, kind: "waiting", title: request.prompt.trim() || "Input", text: `The program waits for you. Type ${request.inputType === "text" ? "an answer" : request.inputType === "integer" ? "a whole number" : "a number"} in the console${s?.type === "input" ? `. It will be stored in ${s.variable}` : ""}.`, scope: e.scope, vars: listVars(e.vars, e.vars) };
  }
  const old = before(events, i), s = statements.get(e.nodeId), base = { step: i + 1, nodeId: e.nodeId, kind: e.kind, scope: e.scope, vars: listVars(e.vars, old) };
  const get = (name: string): Value | undefined => {
    if (name in old) return old[name];
    if (!e.depth) return undefined;
    // Inside a function, a main variable can be read. Arrays are left out, because the function may have changed them.
    for (let n = i - 1; n >= 0; n--) if (!events[n].depth) { const v = events[n].vars[name]; return Array.isArray(v) ? undefined : v; }
    return undefined;
  };
  const filled = (x: Expr) => { const a = printExpr(x), b = printExpr(fill(x, get)); return b === a || b.length > 60 ? undefined : b; };
  const now = (name: string) => show(e.vars[name] ?? null);
  const stored = (name: string) => (name in old ? (show(old[name]) === now(name) ? `${name} keeps the value ${now(name)}.` : `${name} was ${show(old[name])}. Now it is ${now(name)}.`) : `Create the variable ${name} and store ${now(name)} in it.`);
  switch (e.kind) {
    case "start": return { ...base, title: "Start", text: "The program begins here. Follow the arrow to the next block." };
    case "end": return { ...base, title: "End", text: "The program is finished." };
    case "error": return { ...base, title: "The program stopped", text: e.detail };
    case "call": return { ...base, title: e.detail, text: `Go into the function ${e.scope}.${base.vars.length ? ` ${base.vars.map((v) => `${v.name} receives ${v.value}`).join(", ")}.` : ""}` };
    case "return": return { ...base, title: e.detail, text: s?.type === "return" && s.value ? `Leave the function ${e.scope} and take this value back.` : `Leave the function ${e.scope}.`, working: s?.type === "return" && s.value ? filled(s.value) : undefined };
  }
  if (!s) return { ...base, title: e.detail, text: e.detail };
  switch (s.type) {
    case "assignment": {
      const w = filled(s.value), plain = ["num", "str", "bool", "null", "var"].includes(s.value.k), target = `${s.variable}${(s.indices ?? []).map((x) => `[${printExpr(x)}]`).join("")}`;
      return { ...base, title: cut(`${target} = ${printExpr(s.value)}`), working: plain || s.indices?.length ? undefined : `${w ?? cut(printExpr(s.value))} = ${now(s.variable)}`, text: stored(s.variable) };
    }
    case "input": return { ...base, title: `Input for ${s.variable}`, text: `The answer is ${now(s.variable)}. ${stored(s.variable)}` };
    case "output": return { ...base, title: "Output", text: e.output ? "Show this on the screen:" : "Show an empty line on the screen.", output: e.output };
    case "if": case "while": {
      const yes = e.handle === "true" || e.handle === "body", w = filled(s.condition);
      return { ...base, title: `Is ${cut(printExpr(s.condition))}\u00a0?`, working: w, answer: yes ? "TRUE" : "FALSE", text: s.type === "if" ? `The answer is ${yes ? "TRUE" : "FALSE"}, so follow the ${yes ? "TRUE" : "FALSE"} arrow.` : yes ? "The answer is TRUE, so run the steps inside the loop." : "The answer is FALSE, so leave the loop." };
    }
    case "for": case "forEach": return e.handle === "body" ? { ...base, title: `Loop: ${s.variable} = ${now(s.variable)}`, text: `${stored(s.variable)} Run the steps inside the loop.` } : { ...base, title: "Loop finished", text: "Nothing is left to count, so leave the loop." };
    case "call": return { ...base, title: `Back from ${s.name}`, text: s.assignTo ? stored(s.assignTo) : `The function ${s.name} is finished. Continue here.` };
    default: return { ...base, title: cut(e.detail), text: explainStatement(s) };
  }
}
