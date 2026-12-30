import { ExpressionError, parseExpression, parseExpressionList } from "../ir/expression";
import type { ArrayOpName, Expr, InputType, Issue, Program, Stmt } from "../ir/types";
import { hasErrors } from "../ir/types";
import { validateProgram } from "../validators/program";
import { type Flowchart, type FlowNode, HAS_INPUT, NODE_LABELS, OUTPUTS } from "./types";

const TRUE: Expr = { k: "bool", v: true };
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

export function parsePrompt(src: string): Expr | undefined {
  if (!src.trim()) return undefined;
  return /^f["']/.test(src.trim()) ? parseExpression(src) : { k: "str", v: src };
}

/**
 * Turns the free-form graph into structured IR. Every path is followed once; graphs that cannot
 * be written as if / while / for blocks are reported instead of being converted incorrectly.
 */
export function flowchartToProgram(chart: Flowchart): { program: Program | null; issues: Issue[] } {
  const issues: Issue[] = [];
  const err = (message: string, nodeId?: string, severity: Issue["severity"] = "error") => issues.push({ severity, message, nodeId });
  const nodes = new Map(chart.nodes.map((n) => [n.id, n]));
  const out = new Map<string, Map<string, string>>();
  for (const e of chart.edges) {
    const s = nodes.get(e.source), t = nodes.get(e.target);
    if (!s || !t || !OUTPUTS[s.type].includes(e.sourceHandle) || !HAS_INPUT(t.type)) { err("A connection is not valid. Delete it and connect again.", s?.id); continue; }
    const m = out.get(e.source) ?? new Map<string, string>();
    if (m.has(e.sourceHandle)) err("This connection point has more than one outgoing line.", e.source);
    m.set(e.sourceHandle, e.target);
    out.set(e.source, m);
  }
  const go = (id: string, handle = "out") => out.get(id)?.get(handle) ?? null;

  const starts = chart.nodes.filter((n) => n.type === "start"), ends = chart.nodes.filter((n) => n.type === "end");
  if (starts.length !== 1) err(starts.length ? "Use only one Start block." : "Add a Start block.", starts[1]?.id);
  if (ends.length !== 1) err(ends.length ? "Use only one End block. Connect every path to the same End." : "Add an End block.", ends[1]?.id);
  if (hasErrors(issues)) return { program: null, issues };
  const startId = starts[0].id, endId = ends[0].id;

  const visited = new Set<string>([startId]);
  const ex = (n: FlowNode, src: unknown, what: string): Expr => {
    try { return parseExpression(str(src)); }
    catch (e) { if (!(e instanceof ExpressionError)) throw e; err(`${what}: ${e.message}`, n.id); return TRUE; }
  };
  const exList = (n: FlowNode, src: unknown, what: string): Expr[] => {
    try { return parseExpressionList(str(src)); }
    catch (e) { if (!(e instanceof ExpressionError)) throw e; err(`${what}: ${e.message}`, n.id); return []; }
  };

  /** Nodes reachable from `from` in breadth-first order, without passing through `limits`. */
  const reach = (from: string | null, limits: Set<string>): string[] => {
    const seen = new Set<string>(), queue = from ? [from] : [];
    for (let i = 0; i < queue.length; i++) {
      const id = queue[i];
      if (seen.has(id)) continue;
      seen.add(id);
      if (!limits.has(id)) queue.push(...(out.get(id)?.values() ?? []));
    }
    return [...seen];
  };

  type Ctx = { stop: string | null; outer: Set<string>; loop: string | null; fn: boolean };
  const limitsOf = (c: Ctx) => new Set([...c.outer, ...(c.stop ? [c.stop] : [])]);

  const simple = (n: FlowNode): Stmt | null => {
    const d = n.data, id = n.id;
    switch (n.type) {
      case "input": {
        let prompt: Expr | undefined;
        try { prompt = parsePrompt(typeof d.prompt === "string" ? d.prompt : ""); } catch (e) { err(`Prompt: ${(e as Error).message}`, id); }
        const t = str(d.inputType);
        return { type: "input", id, variable: str(d.variable), inputType: (["text", "number", "integer"].includes(t) ? t : "text") as InputType, ...(prompt ? { prompt } : {}) };
      }
      case "output": return { type: "output", id, values: exList(n, d.expression, "Output") };
      case "process": {
        const m = /^([A-Za-z_]\w*)\s*(\[.*\])$/.exec(str(d.variable));
        if (!m) return { type: "assignment", id, variable: str(d.variable), value: ex(n, d.expression, "Calculation") };
        const indices: Expr[] = [];
        let t = ex(n, str(d.variable), "Variable");
        while (t.k === "index") { indices.unshift(t.index); t = t.obj; }
        return { type: "assignment", id, variable: m[1], indices, value: ex(n, d.expression, "Calculation") };
      }
      case "call": return { type: "call", id, name: str(d.name), args: exList(n, d.args, "Arguments"), ...(str(d.assignTo) ? { assignTo: str(d.assignTo) } : {}) };
      case "array": {
        const op = str(d.op), array = str(d.array);
        if (op === "set") return { type: "assignment", id, variable: array, indices: [ex(n, d.index, "Index")], value: ex(n, d.value, "Value") };
        return {
          type: "arrayOp", id, op: op as ArrayOpName, array,
          ...(op === "insert" || (op === "pop" && str(d.index)) ? { index: ex(n, d.index, "Index") } : {}),
          ...(["append", "insert", "remove"].includes(op) ? { value: ex(n, d.value, "Value") } : {}),
          ...(op === "pop" && str(d.assignTo) ? { assignTo: str(d.assignTo) } : {}),
        };
      }
      default: return null;
    }
  };

  const walk = (first: string | null, from: string, c: Ctx): Stmt[] => {
    const stmts: Stmt[] = [];
    let cur = first, prev = from;
    while (true) {
      if (!cur) {
        err(c.fn ? "This path stops here. End every function path with a Return block." : `${NODE_LABELS[nodes.get(prev)!.type]} is not connected to a next block. Every path must lead to End.`, prev);
        return stmts;
      }
      if (cur === c.stop) return stmts;
      if (cur === c.loop) { stmts.push({ type: "continue", id: `${prev}~continue` }); return stmts; }
      const n: FlowNode = nodes.get(cur)!;
      if (n.type === "end") { err(c.loop ? "A path leaves the loop straight to End. Use a Break block to leave a loop." : c.fn ? "A function must finish with Return, not End." : "This path jumps to End from inside a branch. Join both branches first.", prev); return stmts; }
      if (c.outer.has(cur)) { err("This connection jumps out of its branch or loop. Join the branches first, or use Break.", prev); return stmts; }
      if (visited.has(cur)) { err(`Two paths meet at this ${NODE_LABELS[n.type]} block in a way that cannot become code. Use a While loop block to repeat steps.`, cur); return stmts; }
      visited.add(cur);
      prev = cur;
      const id: string = cur;

      if (n.type === "return") { stmts.push({ type: "return", id, ...(str(n.data.value) ? { value: ex(n, n.data.value, "Return value") } : {}) }); return stmts; }
      if (n.type === "break" || n.type === "continue") { stmts.push({ type: n.type, id }); return stmts; }

      if (n.type === "while" || n.type === "for") {
        const inner: Ctx = { stop: id, outer: limitsOf(c), loop: id, fn: c.fn };
        if (!go(id, "body")) err("Connect the loop's BODY to the blocks it should repeat, then connect the last one back to the loop.", id);
        const body = go(id, "body") ? walk(go(id, "body"), id, inner) : [];
        if (n.type === "while") stmts.push({ type: "while", id, condition: ex(n, n.data.condition, "Condition"), body });
        else if (n.data.mode === "each") stmts.push({ type: "forEach", id, variable: str(n.data.variable), iterable: ex(n, n.data.iterable, "Array"), body });
        else stmts.push({
          type: "for", id, variable: str(n.data.variable), start: ex(n, n.data.start, "Start"), stop: ex(n, n.data.stop, "Stop"),
          step: ex(n, str(n.data.step) || "1", "Step"), inclusive: n.data.inclusive === true, body,
        });
        if (!go(id, "done")) err("Connect the loop's DONE exit to the block that runs after the loop.", id);
        cur = go(id, "done");
        if (!cur) return stmts;
        continue;
      }

      if (n.type === "decision") {
        const t = go(id, "true"), f = go(id, "false");
        if (!t) err("Connect the TRUE branch of this decision.", id);
        if (!f) err("Connect the FALSE branch of this decision.", id);
        const condition = ex(n, n.data.condition, "Condition");
        if (!t || !f) return stmts;
        const limits = limitsOf(c);
        const rt = reach(t, limits), rf = reach(f, limits);
        const tLoops = rt.includes(id), fLoops = rf.includes(id);
        if (tLoops && fLoops) { err("Both branches return to this decision, so it can never finish.", id); return stmts; }
        if (tLoops || fLoops) {
          const body = walk(tLoops ? t : f, id, { stop: id, outer: limits, loop: id, fn: c.fn });
          stmts.push({ type: "while", id, condition: tLoops ? condition : { k: "not", e: condition }, body });
          cur = tLoops ? f : t;
          continue;
        }
        const inF = new Set(rf);
        const allowed = (x: string) => inF.has(x) && (x === c.stop || !c.outer.has(x));
        const size = new Map(rt.filter(allowed).map((x) => [x, reach(x, limits).length]));
        let merge: string | null = [...size.keys()].sort((a, b) => size.get(b)! - size.get(a)!)[0] ?? null;
        const s: Stmt = { type: "if", id, condition, then: [], else: [] };
        stmts.push(s);
        if (!merge && c.stop) {
          if (inF.has(c.stop)) merge = f;
          else if (rt.includes(c.stop)) merge = t;
        }
        const inner: Ctx = { ...c, stop: merge ?? c.stop, outer: merge && merge !== c.stop ? limits : c.outer };
        s.then = walk(t, id, inner);
        s.else = walk(f, id, inner);
        if (!merge) return stmts;
        cur = merge;
        continue;
      }
      const st = simple(n);
      if (st) stmts.push(st);
      cur = go(id);
    }
  };

  const functions = chart.nodes.filter((n) => n.type === "function").map((n) => {
    visited.add(n.id);
    const params = str(n.data.params).split(",").map((x) => x.trim()).filter(Boolean);
    if (!go(n.id, "body")) { err("Connect this function to the blocks it should run.", n.id); return { id: n.id, name: str(n.data.name), params, body: [] }; }
    const body = walk(go(n.id, "body"), n.id, { stop: null, outer: new Set(), loop: null, fn: true });
    const last = body.at(-1);
    if (last?.type === "return" && !last.value && body.length > 1) body.pop();
    return { id: n.id, name: str(n.data.name), params, body };
  });
  const body = walk(go(startId), startId, { stop: endId, outer: new Set(), loop: null, fn: false });
  for (const n of chart.nodes)
    if (!visited.has(n.id) && n.type !== "end" && !hasErrors(issues)) err(`This ${NODE_LABELS[n.type]} block is not reachable, so it is left out of the code.`, n.id, "warning");

  const program: Program = { version: 1, startId, endId, functions, body };
  if (!hasErrors(issues)) issues.push(...validateProgram(program));
  return { program: hasErrors(issues) ? null : program, issues };
}
