import { Brackets, CornerDownLeft, FunctionSquare, GitBranch, Keyboard, ListOrdered, type LucideIcon, Monitor, Phone, Play, Repeat, SkipForward, Square, SquareEqual, StepForward } from "lucide-react";
import type { Tr } from "@/lib/i18n/core";
import type { FlowData, FlowNodeType } from "@/engine/flowchart/types";
export const BLOCKS: Record<FlowNodeType, { icon: LucideIcon; color: string; group: string; help: string }> = {
  start: { icon: Play, color: "--node-terminal", group: "Basics", help: "Where the program begins" },
  end: { icon: Square, color: "--node-terminal", group: "Basics", help: "Where the program stops" },
  input: { icon: Keyboard, color: "--node-io", group: "Basics", help: "Ask the user for a value" },
  output: { icon: Monitor, color: "--node-io", group: "Basics", help: "Show text or values" },
  process: { icon: SquareEqual, color: "--node-process", group: "Basics", help: "Calculate and store a value" },
  decision: { icon: GitBranch, color: "--node-decision", group: "Decisions", help: "Choose TRUE or FALSE" },
  while: { icon: Repeat, color: "--node-loop", group: "Loops", help: "Repeat while a condition is true" },
  for: { icon: ListOrdered, color: "--node-loop", group: "Loops", help: "Count, or visit each item" },
  break: { icon: SkipForward, color: "--node-jump", group: "Loops", help: "Leave the loop" },
  continue: { icon: StepForward, color: "--node-jump", group: "Loops", help: "Go to the next repetition" },
  array: { icon: Brackets, color: "--node-process", group: "Data", help: "Add, change or remove items" },
  function: { icon: FunctionSquare, color: "--node-function", group: "Functions", help: "Define reusable steps" },
  call: { icon: Phone, color: "--node-function", group: "Functions", help: "Run a function" },
  return: { icon: CornerDownLeft, color: "--node-function", group: "Functions", help: "Give back a result" },
};
export function blockText(type: FlowNodeType, d: FlowData): string {
  const s = (k: string) => String(d[k] ?? "");
  switch (type) {
    case "start": return "Start";
    case "end": return "End";
    case "break": return "Break";
    case "continue": return "Continue";
    case "input": return `${s("variable")} (${{ text: "text", number: "number", integer: "whole number" }[s("inputType")] ?? "text"})`;
    case "output": return s("expression") || "(empty line)";
    case "process": return `${s("variable")} = ${s("expression")}`;
    case "decision": return `${s("condition")} ?`;
    case "while": return s("condition");
    case "for": return d.mode === "each" ? `each ${s("variable")} in ${s("iterable")}` : `${s("variable")} from ${s("start")} ${d.inclusive ? "to" : "to before"} ${s("stop")}${s("step") && s("step") !== "1" ? ` step ${s("step")}` : ""}`;
    case "function": return `${s("name")}(${s("params")})`;
    case "call": return `${s("assignTo") ? `${s("assignTo")} = ` : ""}${s("name")}(${s("args")})`;
    case "return": return s("value") || "(no value)";
    case "array": {
      const a = s("array");
      return ({ append: `add ${s("value")} to ${a}`, insert: `insert ${s("value")} in ${a} at ${s("index")}`, remove: `remove ${s("value")} from ${a}`, set: `${a}[${s("index")}] = ${s("value")}`, pop: `${s("assignTo") ? `${s("assignTo")} = ` : ""}take ${s("index") ? `item ${s("index")}` : "last"} from ${a}`, sort: `sort ${a}`, reverse: `reverse ${a}` } as Record<string, string>)[s("op")] ?? "";
    }
  }
}
/** Block text for the reader. Expressions, outputs and conditions are code, so they are never translated. */
export const blockLabel = (type: FlowNodeType, d: FlowData, tr: Tr) => { const text = blockText(type, d); return ["process", "decision", "while"].includes(type) || (type === "output" && d.expression) || (type === "return" && d.value) ? text : tr(text); };
