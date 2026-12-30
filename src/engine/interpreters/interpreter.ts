import { printExpr } from "../ir/expression";
import type { Expr, InputType, Program, Stmt } from "../ir/types";
import { assignedIn } from "../ir/walk";
import { binary, callBuiltin, compare, display, guardList, indexInto, LIMITS, RuntimeProblem, toNumber, truthy, type Value } from "./values";

export type Vars = Record<string, Value>;
export interface ExecEvent {
  kind: "start" | "step" | "branch" | "output" | "input" | "call" | "return" | "end" | "error";
  nodeId: string;
  /** Outgoing connection followed by a decision or loop. */
  handle?: string;
  detail: string;
  /** Number of function calls around this step. */
  depth: number;
  scope: string;
  vars: Vars;
  output?: string;
}
export interface InputRequest { kind: "need-input"; nodeId: string; prompt: string; inputType: InputType }
type Gen<T> = Generator<ExecEvent | InputRequest, T, string | undefined>;
type Frame = { name: string; vars: Map<string, Value>; locals: Set<string> };
type Signal = { t: "break" } | { t: "continue" } | { t: "return"; v: Value } | null;

export interface RunOptions { maxSteps?: number; snapshots?: boolean }

/** Executes IR one event at a time. Never evaluates source code, so it is safe on the server. */
export function* interpret(p: Program, opts: RunOptions = {}): Gen<void> {
  const maxSteps = opts.maxSteps ?? LIMITS.steps, snapshots = opts.snapshots !== false;
  const globals: Frame = { name: "main", vars: new Map(), locals: new Set() };
  const fns = new Map(p.functions.map((f) => [f.name, { ...f, locals: new Set([...f.params, ...assignedIn(f.body)]) }]));
  let frame = globals, steps = 0, outputSize = 0, depth = 0, current = p.startId;

  const event = (kind: ExecEvent["kind"], nodeId: string, detail: string, extra: Partial<ExecEvent> = {}): ExecEvent => ({
    kind, nodeId, detail, depth, scope: frame.name, vars: snapshots ? structuredClone(Object.fromEntries(frame.vars)) : {}, ...extra,
  });
  const tick = () => {
    if (++steps > maxSteps) throw new RuntimeProblem(`Stopped after ${maxSteps.toLocaleString("en-US")} steps. This looks like an infinite loop. Check what makes the loop condition become false.`);
  };
  const read = (name: string): Value => {
    if (frame.vars.has(name)) return frame.vars.get(name)!;
    if (frame !== globals && !frame.locals.has(name) && globals.vars.has(name)) return globals.vars.get(name)!;
    throw new RuntimeProblem(`"${name}" has no value yet. Set it before using it.`);
  };
  const write = (name: string, v: Value) => { frame.vars.set(name, v); };
  const short = (v: Value) => { const s = display(v, true); return s.length > 80 ? `${s.slice(0, 77)}...` : s; };

  function* ev(e: Expr): Gen<Value> {
    switch (e.k) {
      case "num": case "str": case "bool": return e.v;
      case "null": return null;
      case "var": return read(e.name);
      case "list": { const out: Value[] = []; for (const x of e.items) out.push(yield* ev(x)); return out; }
      case "index": { const o = yield* ev(e.obj), i = yield* ev(e.index); const n = indexInto(o, i); return (o as Value[])[n]; }
      case "bin": { const l = yield* ev(e.l); return binary(e.op, l, yield* ev(e.r)); }
      case "cmp": { const l = yield* ev(e.l); return compare(e.op, l, yield* ev(e.r)); }
      case "logic": { const l = yield* ev(e.l); return truthy(l) === (e.op === "or") ? l : yield* ev(e.r); }
      case "not": return !truthy(yield* ev(e.e));
      case "neg": return binary("-", 0, yield* ev(e.e));
      case "tpl": { let s = ""; for (const x of e.parts) s = binary("+", s, typeof x === "string" ? x : display(yield* ev(x))) as string; return s; }
      case "call": { const args: Value[] = []; for (const x of e.args) args.push(yield* ev(x)); return yield* invoke(e.name, args); }
    }
  }
  function* invoke(name: string, args: Value[]): Gen<Value> {
    tick();
    const f = fns.get(name);
    if (!f) return callBuiltin(name, args);
    if (++depth > LIMITS.depth) throw new RuntimeProblem(`"${name}" calls itself too many times. Check the condition that stops the recursion.`);
    const caller = frame, callerNode = current;
    frame = { name, vars: new Map(f.params.map((q, i) => [q, args[i]])), locals: f.locals };
    yield event("call", f.id, `Call ${name}(${args.map(short).join(", ")})`, { handle: "body" });
    const sig = yield* block(f.body);
    const v = sig?.t === "return" ? sig.v : null;
    frame = caller; current = callerNode; depth--;
    return v;
  }
  function* cond(s: { id: string }, e: Expr, yes: string, no: string): Gen<boolean> {
    const r = truthy(yield* ev(e));
    yield event("branch", s.id, `${printExpr(e)} is ${r ? "TRUE" : "FALSE"}`, { handle: r ? yes : no });
    return r;
  }
  function* loopBody(body: Stmt[]): Gen<Signal> {
    const sig = yield* block(body);
    return sig?.t === "continue" ? null : sig;
  }
  function* block(stmts: Stmt[]): Gen<Signal> {
    for (const s of stmts) {
      tick(); current = s.id;
      const sig = yield* exec(s);
      if (sig) return sig;
    }
    return null;
  }
  function* exec(s: Stmt): Gen<Signal> {
    switch (s.type) {
      case "assignment": {
        const v = yield* ev(s.value);
        if (s.indices?.length) {
          let target = read(s.variable);
          for (const [n, i] of s.indices.entries()) {
            const at = indexInto(target, yield* ev(i));
            if (typeof target === "string") throw new RuntimeProblem("The letters of a text cannot be changed. Create a new text instead.");
            if (n === s.indices.length - 1) (target as Value[])[at] = v; else target = (target as Value[])[at];
          }
        } else write(s.variable, v);
        yield event("step", s.id, `${s.variable} = ${short(s.indices?.length ? read(s.variable) : v)}`);
        return null;
      }
      case "input": {
        const prompt = s.prompt ? display(yield* ev(s.prompt)) : `Enter ${s.variable}: `;
        const raw = ((yield { kind: "need-input", nodeId: s.id, prompt, inputType: s.inputType }) ?? "").slice(0, 1000);
        let v: Value = raw;
        if (s.inputType !== "text") {
          const n = Number(raw);
          if (!raw.trim() || !Number.isFinite(n) || (s.inputType === "integer" && !Number.isInteger(n)))
            throw new RuntimeProblem(`"${raw}" is not a ${s.inputType === "integer" ? "whole " : ""}number.`);
          v = n;
        }
        write(s.variable, v);
        yield event("input", s.id, `${s.variable} = ${short(v)}`);
        return null;
      }
      case "output": {
        const parts: string[] = [];
        for (const e of s.values) parts.push(display(yield* ev(e)));
        const output = parts.join(" ");
        if ((outputSize += output.length + 1) > LIMITS.output) throw new RuntimeProblem("The program produced too much output and was stopped.");
        yield event("output", s.id, `Output: ${output.slice(0, 80)}`, { output });
        return null;
      }
      case "if": return yield* block((yield* cond(s, s.condition, "true", "false")) ? s.then : s.else);
      case "while":
        while (true) {
          tick(); current = s.id;
          if (!(yield* cond(s, s.condition, "body", "done"))) return null;
          const sig = yield* loopBody(s.body);
          if (sig?.t === "break") return null;
          if (sig) return sig;
        }
      case "for": {
        const start = yield* ev(s.start), stop = yield* ev(s.stop), step = yield* ev(s.step);
        if (typeof start !== "number" || typeof stop !== "number" || typeof step !== "number") throw new RuntimeProblem("Start, stop and step of a For loop must be numbers.");
        if (step === 0) throw new RuntimeProblem("The step of a For loop cannot be 0.");
        for (let i = start; step > 0 ? (s.inclusive ? i <= stop : i < stop) : s.inclusive ? i >= stop : i > stop; i += step) {
          tick(); current = s.id;
          write(s.variable, i);
          yield event("branch", s.id, `${s.variable} = ${i}, repeat the body`, { handle: "body" });
          const sig = yield* loopBody(s.body);
          if (sig?.t === "break") return null;
          if (sig) return sig;
        }
        yield event("branch", s.id, "Loop finished", { handle: "done" });
        return null;
      }
      case "forEach": {
        const items = yield* ev(s.iterable);
        if (!Array.isArray(items) && typeof items !== "string") throw new RuntimeProblem("A For each loop needs an array or text.");
        for (let i = 0; i < items.length; i++) {
          tick(); current = s.id;
          write(s.variable, items[i]);
          yield event("branch", s.id, `${s.variable} = ${short(items[i])}, repeat the body`, { handle: "body" });
          const sig = yield* loopBody(s.body);
          if (sig?.t === "break") return null;
          if (sig) return sig;
        }
        yield event("branch", s.id, "Loop finished", { handle: "done" });
        return null;
      }
      case "call": {
        const args: Value[] = [];
        for (const e of s.args) args.push(yield* ev(e));
        const v = yield* invoke(s.name, args);
        if (s.assignTo) write(s.assignTo, v);
        yield event("step", s.id, s.assignTo ? `${s.assignTo} = ${short(v)}` : `${s.name} finished`);
        return null;
      }
      case "return": {
        const v = s.value ? yield* ev(s.value) : null;
        yield event("return", s.id, s.value ? `Return ${short(v)}` : "Return");
        return { t: "return", v };
      }
      case "break": case "continue":
        yield event("step", s.id, s.type === "break" ? "Leave the loop" : "Go to the next repetition");
        return { t: s.type };
      case "arrayOp": {
        const a = read(s.array);
        if (!Array.isArray(a)) throw new RuntimeProblem(`"${s.array}" is not an array.`);
        const index = s.index ? yield* ev(s.index) : undefined, value = s.value ? yield* ev(s.value) : null;
        if (s.op === "append") { a.push(value); guardList(a); }
        else if (s.op === "insert") { a.splice(toNumber(index!, true), 0, value); guardList(a); }
        else if (s.op === "remove") {
          const at = a.findIndex((x) => compare("==", x, value));
          if (at < 0) throw new RuntimeProblem(`${short(value)} is not in ${s.array}.`);
          a.splice(at, 1);
        } else if (s.op === "pop") {
          if (!a.length) throw new RuntimeProblem(`${s.array} is empty, so nothing can be removed.`);
          const [v] = a.splice(index === undefined ? a.length - 1 : indexInto(a, index), 1);
          if (s.assignTo) write(s.assignTo, v);
        } else if (s.op === "sort") a.sort((x, y) => (compare("<", x, y) ? -1 : compare(">", x, y) ? 1 : 0));
        else a.reverse();
        yield event("step", s.id, `${s.array} = ${short(a)}`);
        return null;
      }
    }
  }

  try {
    yield event("start", p.startId, "Program started");
    yield* block(p.body);
    current = p.endId;
    yield event("end", p.endId, "Program finished");
  } catch (e) {
    const message = e instanceof RuntimeProblem ? e.message : e instanceof RangeError ? "The program used too much memory or nesting." : null;
    if (message === null) throw e;
    yield event("error", current, message);
  }
}

export interface RunResult { output: string[]; error?: string; vars: Vars; steps: number; iterations: number; decisions: string[] }
/** Runs to completion with prepared inputs. */
export function runProgram(p: Program, inputs: string[], maxSteps?: number): RunResult {
  const gen = interpret(p, { maxSteps, snapshots: false });
  const res: RunResult = { output: [], vars: {}, steps: 0, iterations: 0, decisions: [] };
  let i = 0, r = gen.next();
  while (!r.done) {
    const e = r.value;
    if (e.kind === "need-input") {
      if (i >= inputs.length) { res.error = "The program asked for more input than the test provides."; break; }
      r = gen.next(inputs[i++]);
      continue;
    }
    res.steps++;
    if (e.output !== undefined) res.output.push(e.output);
    if (e.kind === "error") res.error = e.detail;
    if (e.kind === "branch") {
      if (e.handle === "body") res.iterations++;
      if (e.handle === "true" || e.handle === "false") res.decisions.push(e.handle.toUpperCase());
    }
    r = gen.next();
  }
  return res;
}
/** Final values of the main program's variables. */
export function finalVariables(p: Program, inputs: string[]): Vars {
  const gen = interpret(p);
  let vars: Vars = {}, i = 0, r = gen.next();
  while (!r.done) {
    if (r.value.kind === "need-input") { if (i >= inputs.length) break; r = gen.next(inputs[i++]); continue; }
    if (r.value.scope === "main") vars = r.value.vars;
    r = gen.next();
  }
  return vars;
}
