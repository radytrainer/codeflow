"use client";
import { useCallback, useRef, useState } from "react";
import { autoArrange } from "@/engine/flowchart/from-ir";
import { flowchartToProgram } from "@/engine/flowchart/to-ir";
import { connectionProblem, DEFAULT_DATA, type FlowData, type Flowchart, type FlowEdge, type FlowNodeType, HAS_INPUT, nodeHeight, OUTPUTS } from "@/engine/flowchart/types";

const uid = (t: string) => `${t}-${crypto.randomUUID().slice(0, 8)}`;
const edge = (source: string, sourceHandle: string, target: string, targetHandle = "in"): FlowEdge => ({ id: `${source}:${sourceHandle}->${target}`, source, sourceHandle, target, targetHandle });

/** Editable flowchart with undo history. `onChange` receives every new version. */
export function useFlowDocument(initial: Flowchart, onChange?: (c: Flowchart) => void) {
  const [chart, setChart] = useState(initial);
  const [selected, setSelected] = useState<string[]>([]);
  const cur = useRef(initial), past = useRef<Flowchart[]>([]), future = useRef<Flowchart[]>([]), last = useRef({ key: "", at: 0 });
  const [depth, setDepth] = useState({ undo: 0, redo: 0 });

  const put = useCallback((c: Flowchart) => { cur.current = c; setChart(c); setDepth({ undo: past.current.length, redo: future.current.length }); onChange?.(c); }, [onChange]);
  /** Records an undo step. Changes with the same key in quick succession are merged. */
  const commit = useCallback((c: Flowchart, key = "") => {
    const now = Date.now();
    if (!key || key !== last.current.key || now - last.current.at > 1200) { past.current = [...past.current.slice(-99), cur.current]; future.current = []; }
    last.current = { key, at: now };
    put(c);
  }, [put]);
  const travel = useCallback((from: typeof past, to: typeof past) => {
    const c = from.current.pop();
    if (!c) return;
    to.current.push(cur.current); last.current = { key: "", at: 0 }; put(c);
  }, [put]);

  const connect = useCallback((source: string, handle: string, target: string, targetHandle?: string): string | null => {
    const c = cur.current, problem = connectionProblem(c, { source, sourceHandle: handle, target });
    if (problem) return problem;
    const edges = c.edges.filter((e) => !(e.source === source && e.sourceHandle === handle));
    commit({ ...c, edges: [...edges, edge(source, handle, target, targetHandle ?? "in")] });
    return null;
  }, [commit]);

  /** Adds a block. Without a position it is inserted after the selection, or before End. */
  const add = useCallback((type: FlowNodeType, position?: { x: number; y: number }) => {
    const c = cur.current, id = uid(type);
    const taken = new Set(c.nodes.map((n) => n.data.variable));
    const data: FlowData = { ...DEFAULT_DATA[type] };
    if (type === "input" || type === "process") for (let i = 2, b = data.variable; taken.has(data.variable); i++) data.variable = `${b}${i}`;
    let edges = c.edges, nodes = c.nodes;
    if (!position) {
      const sel = selected.at(-1);
      const from = c.nodes.find((n) => n.id === sel), free = from && OUTPUTS[from.type].find((h) => !c.edges.some((e) => e.source === from.id && e.sourceHandle === h));
      const end = c.nodes.find((n) => n.type === "end");
      // An empty decision is filled on its TRUE side first, then on its FALSE side.
      const side = (h: string) => c.edges.find((e) => e.source === from?.id && e.sourceHandle === h);
      const last = from?.type === "decision" && side("true")?.target === side("false")?.target ? "true" : from && OUTPUTS[from.type].at(-1);
      const along = !HAS_INPUT(type) ? undefined : c.edges.find((e) => e.id === sel) ?? (from && !free ? side(last!) : undefined)
        ?? (!sel ? c.edges.find((e) => e.target === end?.id) : undefined);
      const outs = OUTPUTS[type];
      if (along) {
        edges = c.edges.filter((e) => e !== along);
        edges.push(edge(along.source, along.sourceHandle, id), ...(type === "decision" ? outs : outs.slice(-1)).map((h) => edge(id, h, along.target, along.targetHandle)));
      } else if (from && free && HAS_INPUT(type)) {
        edges = [...c.edges, edge(from.id, free, id)];
        if ((from.type === "while" || from.type === "for") && free === "body" && outs.includes("out")) edges.push(edge(id, "out", from.id, "back"));
      } else if (!sel && HAS_INPUT(type)) {
        const start = c.nodes.find((n) => n.type === "start");
        if (start && !c.edges.some((e) => e.source === start.id)) edges = [...c.edges, edge(start.id, "out", id), ...(end ? (type === "decision" ? outs : outs.slice(-1)).map((h) => edge(id, h, end.id)) : [])];
      }
      const source = c.nodes.find((n) => n.id === (along?.source ?? (edges !== c.edges ? edges.find((e) => e.target === id)?.source : undefined)));
      if (source) {
        position = { x: source.position.x, y: source.position.y + nodeHeight(source.type) + 52 };
        const y = position.y, room = nodeHeight(type) + 52;
        nodes = nodes.map((n) => (n.id !== source.id && n.position.y >= y - 30 ? { ...n, position: { ...n.position, y: n.position.y + room } } : n));
      } else position = { x: Math.max(0, ...c.nodes.map((n) => n.position.x)) + 260, y: 0 };
    }
    let next: Flowchart = { version: 1, nodes: [...nodes, { id, type, position, data }], edges };
    if (edges !== c.edges) { const { program } = flowchartToProgram(next); if (program) next = autoArrange(next, program); }
    commit(next);
    setSelected([id]);
    return id;
  }, [commit, selected]);

  const remove = useCallback((ids: string[]) => {
    const c = cur.current, gone = new Set(ids), nodes = c.nodes.filter((n) => !gone.has(n.id));
    let edges = c.edges.filter((e) => !gone.has(e.id));
    // Closing the gap keeps the chart connected when a simple block is deleted.
    for (const id of ids) {
      const outs = edges.filter((e) => e.source === id), target = outs[0]?.target;
      if (c.nodes.some((n) => n.id === id)) {
        const heal = target && outs.every((e) => e.target === target) && !gone.has(target) ? edges.filter((e) => e.target === id && !gone.has(e.source) && e.source !== target).map((e) => edge(e.source, e.sourceHandle, target, outs[0].targetHandle)) : [];
        edges = [...edges.filter((e) => e.source !== id && e.target !== id), ...heal];
      }
    }
    if (nodes.length !== c.nodes.length || edges.length !== c.edges.length) commit({ version: 1, nodes, edges });
    setSelected([]);
  }, [commit]);

  return {
    chart, selected, setSelected, commit, connect, add, remove,
    replace: (c: Flowchart) => { commit(c); setSelected([]); },
    /** Live drag movement. Call `commit` through `beginMove` first so it can be undone. */
    beginMove: () => commit(cur.current),
    move: (moves: Map<string, { x: number; y: number }>) => put({
      ...cur.current, nodes: cur.current.nodes.map((n) => (moves.has(n.id) ? { ...n, position: moves.get(n.id)! } : n)),
      edges: cur.current.edges.map((e) => (moves.has(e.source) || moves.has(e.target) ? { id: e.id, source: e.source, sourceHandle: e.sourceHandle, target: e.target, targetHandle: e.targetHandle } : e)),
    }),
    update: (id: string, data: FlowData) => commit({ ...cur.current, nodes: cur.current.nodes.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...data } } : n)) }, `edit:${id}`),
    duplicate: (ids: string[]) => {
      const c = cur.current, copies = c.nodes.filter((n) => ids.includes(n.id) && n.type !== "start" && n.type !== "end").map((n) => ({ ...n, id: uid(n.type), position: { x: n.position.x + 40, y: n.position.y + 40 }, data: { ...n.data } }));
      if (copies.length) { commit({ ...c, nodes: [...c.nodes, ...copies] }); setSelected(copies.map((n) => n.id)); }
    },
    undo: () => travel(past, future), redo: () => travel(future, past), canUndo: depth.undo > 0, canRedo: depth.redo > 0,
  };
}
export type FlowDocument = ReturnType<typeof useFlowDocument>;
