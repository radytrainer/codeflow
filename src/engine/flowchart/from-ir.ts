import { printExpr } from "../ir/expression";
import type { Expr, FunctionDef, Program, Stmt } from "../ir/types";
import { type FlowData, type Flowchart, type FlowEdge, type FlowNodeType, NODE_W, nodeHeight } from "./types";

const GAP = 52, LANE = 34, HALF = NODE_W / 2;
type Box = { l: number; r: number; h: number };
const typeOf = (s: Stmt): FlowNodeType =>
  s.type === "assignment" ? (s.indices?.length === 1 ? "array" : "process") : s.type === "if" ? "decision"
    : s.type === "forEach" ? "for" : s.type === "arrayOp" ? "array" : s.type;

export function dataOf(s: Stmt): FlowData {
  const p = (e?: Expr) => (e ? printExpr(e) : "");
  switch (s.type) {
    case "assignment":
      return s.indices?.length === 1
        ? { op: "set", array: s.variable, index: p(s.indices[0]), value: p(s.value), assignTo: "" }
        : { variable: s.variable + (s.indices ?? []).map((i) => `[${p(i)}]`).join(""), expression: p(s.value) };
    case "input": return { variable: s.variable, inputType: s.inputType, prompt: !s.prompt ? "" : s.prompt.k === "str" ? s.prompt.v : p(s.prompt) };
    case "output": return { expression: s.values.map(p).join(", ") };
    case "if": case "while": return { condition: p(s.condition) };
    case "for": return { mode: "range", variable: s.variable, start: p(s.start), stop: p(s.stop), step: p(s.step), inclusive: s.inclusive, iterable: "" };
    case "forEach": return { mode: "each", variable: s.variable, iterable: p(s.iterable), start: "1", stop: "10", step: "1", inclusive: true };
    case "call": return { name: s.name, args: s.args.map(p).join(", "), assignTo: s.assignTo ?? "" };
    case "return": return { value: p(s.value) };
    case "arrayOp": return { op: s.op, array: s.array, index: p(s.index), value: p(s.value), assignTo: s.assignTo ?? "" };
    default: return {};
  }
}

const isLoop = (s: Stmt): s is Extract<Stmt, { body: Stmt[] }> => s.type === "while" || s.type === "for" || s.type === "forEach";
const terminal = (s: Stmt) => s.type === "return" || s.type === "break" || s.type === "continue";
const branchOffset = (inner: number, empty: boolean) => (empty ? HALF + LANE : Math.max(HALF + 30, inner + 26));

function measure(stmts: Stmt[]): Box {
  const box: Box = { l: stmts.length ? HALF : 0, r: stmts.length ? HALF : 0, h: 0 };
  stmts.forEach((s, i) => {
    const m = measureStmt(s);
    box.l = Math.max(box.l, m.l); box.r = Math.max(box.r, m.r);
    box.h += m.h + (i ? GAP : 0);
  });
  return box;
}
function measureStmt(s: Stmt): Box {
  const h = nodeHeight(typeOf(s));
  if (s.type === "if") {
    const t = measure(s.then), f = measure(s.else);
    return {
      l: branchOffset(t.r, !s.then.length) + t.l, r: branchOffset(f.l, !s.else.length) + f.r,
      h: h + Math.max(t.h, f.h) + GAP,
    };
  }
  if (isLoop(s)) {
    const b = measure(s.body);
    return { l: Math.max(b.l, HALF) + LANE * 1.5, r: Math.max(b.r, HALF) + LANE * 1.5, h: h + GAP + b.h + GAP / 2 };
  }
  return { l: HALF, r: HALF, h };
}

export class LayoutError extends Error { constructor(m: string, public line?: number) { super(m); } }

/** Builds an arranged flowchart. Statement ids become block ids, so the mapping is preserved. */
export function programToFlowchart(p: Program): Flowchart {
  const chart: Flowchart = { version: 1, nodes: [], edges: [] };
  type Port = { source: string; handle: string; lane?: number };
  const node = (id: string, type: FlowNodeType, cx: number, y: number, data: FlowData) =>
    chart.nodes.push({ id, type, position: { x: Math.round(cx - HALF), y: Math.round(y) }, data });
  const link = (ports: Port[], target: string, targetHandle = "in", back?: { backX: number; backY: number }) =>
    ports.forEach((o) => chart.edges.push({
      id: `${o.source}:${o.handle}->${target}`, source: o.source, sourceHandle: o.handle, target, targetHandle,
      ...(o.lane ? { lane: o.lane } : {}), ...back,
    }));

  const place = (stmts: Stmt[], cx: number, y: number, ports: Port[]): Port[] => {
    for (const s of stmts) {
      if (!ports.length) throw new LayoutError("Code after return, break or continue can never run. Remove it to create a flowchart.", s.line);
      const type = typeOf(s), h = nodeHeight(type);
      node(s.id, type, cx, y, dataOf(s));
      link(ports, s.id);
      if (s.type === "if") {
        const t = measure(s.then), f = measure(s.else);
        ports = [
          ...place(s.then, cx - branchOffset(t.r, !s.then.length), y + h + GAP / 2, [{ source: s.id, handle: "true", lane: s.then.length ? undefined : -(HALF + LANE) }]),
          ...place(s.else, cx + branchOffset(f.l, !s.else.length), y + h + GAP / 2, [{ source: s.id, handle: "false", lane: s.else.length ? undefined : HALF + LANE }]),
        ];
      } else if (isLoop(s)) {
        const b = measure(s.body);
        link(place(s.body, cx, y + h + GAP, [{ source: s.id, handle: "body" }]), s.id, "back", { backX: -(Math.max(b.l, HALF) + LANE), backY: h + GAP + b.h + GAP / 3 });
        ports = [{ source: s.id, handle: "done", lane: Math.max(b.r, HALF) + LANE }];
      } else ports = terminal(s) ? [] : [{ source: s.id, handle: "out" }];
      y += measureStmt(s).h + GAP;
    }
    return ports;
  };

  const main = measure(p.body);
  node(p.startId, "start", 0, 0, {});
  const ports = place(p.body, 0, 48 + GAP, [{ source: p.startId, handle: "out" }]);
  node(p.endId, "end", 0, 48 + GAP + main.h + (p.body.length ? GAP : 0), {});
  link(ports, p.endId);

  let x = Math.max(main.r, HALF) + 80;
  for (const f of p.functions) {
    const body = withReturn(f), m = measure(body), cx = x + Math.max(m.l, HALF);
    node(f.id, "function", cx, 0, { name: f.name, params: f.params.join(", ") });
    place(body, cx, 68 + GAP, [{ source: f.id, handle: "body" }]);
    x = cx + Math.max(m.r, HALF) + 80;
  }
  return chart;
}

function endsPath(stmts: Stmt[]): boolean {
  const s = stmts.at(-1);
  return !!s && (terminal(s) || (s.type === "if" && endsPath(s.then) && endsPath(s.else)));
}
const withReturn = (f: FunctionDef): Stmt[] => (endsPath(f.body) ? f.body : [...f.body, { type: "return", id: `${f.id}-return` }]);

/** Repositions an existing chart. Falls back to layers when the chart is not valid yet. */
export function autoArrange(chart: Flowchart, program: Program | null): Flowchart {
  const pos = new Map<string, { x: number; y: number }>(), routes = new Map<string, FlowEdge>();
  if (program) {
    const ideal = programToFlowchart(program);
    ideal.nodes.forEach((n) => pos.set(n.id, n.position));
    ideal.edges.forEach((e) => routes.set(`${e.source}:${e.sourceHandle}->${e.target}`, e));
  }
  const missing = chart.nodes.filter((n) => !pos.has(n.id));
  if (missing.length) {
    const depth = new Map<string, number>();
    const queue = missing.filter((n) => !chart.edges.some((e) => e.target === n.id)).map((n) => n.id);
    if (!queue.length) queue.push(missing[0].id);
    queue.forEach((q) => depth.set(q, 0));
    for (let i = 0; i < queue.length; i++)
      for (const e of chart.edges.filter((x) => x.source === queue[i]))
        if (!depth.has(e.target)) { depth.set(e.target, depth.get(queue[i])! + 1); queue.push(e.target); }
    const cols = new Map<number, number>(), x0 = program ? Math.max(...[...pos.values()].map((p) => p.x)) + 280 : 0;
    for (const n of missing) {
      const d = depth.get(n.id) ?? 0, c = cols.get(d) ?? 0;
      cols.set(d, c + 1);
      pos.set(n.id, { x: x0 + c * (NODE_W + 50), y: d * 150 });
    }
  }
  return {
    version: 1,
    nodes: chart.nodes.map((n) => ({ ...n, position: pos.get(n.id) ?? n.position })),
    edges: chart.edges.map(({ id, source, sourceHandle, target, targetHandle }) => {
      const r = routes.get(`${source}:${sourceHandle}->${target}`);
      const loop = ["while", "for"].includes(chart.nodes.find((n) => n.id === target)?.type ?? "");
      return { id, source, sourceHandle, target, targetHandle: loop ? (r?.targetHandle ?? targetHandle) : "in", ...(r?.lane ? { lane: r.lane } : {}), ...(loop && r?.backX ? { backX: r.backX, backY: r.backY } : {}) };
    }),
  };
}
