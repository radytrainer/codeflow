import { z } from "zod";

export const NODE_TYPES = [
  "start", "end", "input", "output", "process", "decision", "while", "for",
  "function", "call", "return", "array", "break", "continue",
] as const;
export type FlowNodeType = (typeof NODE_TYPES)[number];
export type FlowData = Record<string, string | boolean>;

export interface FlowNode { id: string; type: FlowNodeType; position: { x: number; y: number }; data: FlowData }
export interface FlowEdge { id: string; source: string; sourceHandle: string; target: string; targetHandle?: string;
  /** Routing hints from auto-arrange: side lane from the source centre, and the return lane of a loop. */
  lane?: number; backX?: number; backY?: number }
export interface Flowchart { version: 1; nodes: FlowNode[]; edges: FlowEdge[] }

const id = z.string().min(1).max(80);
export const flowchartSchema: z.ZodType<Flowchart> = z.object({
  version: z.literal(1),
  nodes: z.array(z.object({
    id,
    type: z.enum(NODE_TYPES),
    position: z.object({ x: z.number(), y: z.number() }),
    data: z.record(z.string().max(40), z.union([z.string().max(4000), z.boolean()])),
  })).max(400),
  edges: z.array(z.object({
    id: z.string().min(1).max(200), source: id, sourceHandle: z.string().max(20), target: id,
    targetHandle: z.string().max(20).optional(), lane: z.number().optional(), backX: z.number().optional(), backY: z.number().optional(),
  })).max(800),
}).refine((f) => new Set(f.nodes.map((n) => n.id)).size === f.nodes.length, "Block IDs must be unique");

/** Outgoing connection points for each block type. */
export const OUTPUTS: Record<FlowNodeType, string[]> = {
  start: ["out"], end: [], input: ["out"], output: ["out"], process: ["out"], decision: ["true", "false"],
  while: ["body", "done"], for: ["body", "done"], function: ["body"], call: ["out"], return: [], array: ["out"],
  break: [], continue: [],
};
export const HAS_INPUT = (t: FlowNodeType) => t !== "start" && t !== "function";

export const DEFAULT_DATA: Record<FlowNodeType, FlowData> = {
  start: {}, end: {}, break: {}, continue: {},
  input: { variable: "value", inputType: "number", prompt: "" },
  output: { expression: '"Hello"' },
  process: { variable: "total", expression: "0" },
  decision: { condition: "score >= 50" },
  while: { condition: "count <= 10" },
  for: { mode: "range", variable: "i", start: "1", stop: "10", step: "1", inclusive: true, iterable: "items" },
  function: { name: "calculate", params: "a, b" },
  call: { name: "calculate", args: "", assignTo: "result" },
  return: { value: "" },
  array: { op: "append", array: "items", index: "", value: "0", assignTo: "" },
};
export const NODE_LABELS: Record<FlowNodeType, string> = {
  start: "Start", end: "End", input: "Input", output: "Output", process: "Process", decision: "Decision",
  while: "While loop", for: "For loop", function: "Function", call: "Function call", return: "Return",
  array: "Array operation", break: "Break", continue: "Continue",
};
export const NODE_W = 208;
export const nodeHeight = (t: FlowNodeType) =>
  t === "decision" ? 112 : ["start", "end", "break", "continue"].includes(t) ? 48 : 68;

export function connectionProblem(chart: Pick<Flowchart, "nodes">, c: { source: string; sourceHandle?: string | null; target: string }): string | null {
  const s = chart.nodes.find((n) => n.id === c.source), t = chart.nodes.find((n) => n.id === c.target);
  if (!s || !t) return "Both blocks must exist.";
  if (!OUTPUTS[s.type].includes(c.sourceHandle ?? "")) return `${NODE_LABELS[s.type]} cannot start this connection.`;
  if (!HAS_INPUT(t.type)) return `Nothing can connect into a ${NODE_LABELS[t.type]} block.`;
  if (s.id === t.id && s.type !== "while" && s.type !== "for") return "A block cannot connect to itself.";
  return null;
}
export const emptyFlowchart = (): Flowchart => ({
  version: 1,
  nodes: [
    { id: "start", type: "start", position: { x: 0, y: 0 }, data: {} },
    { id: "end", type: "end", position: { x: 0, y: 320 }, data: {} },
  ],
  edges: [],
});
