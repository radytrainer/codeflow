import { printExpr } from "../ir/expression";
import type { FunctionDef, Program, Stmt } from "../ir/types";
import { blocksOf } from "../ir/walk";

export function explainStatement(s: Stmt): string {
  const p = printExpr;
  switch (s.type) {
    case "assignment": return `Calculate ${p(s.value)} and store the result in ${s.variable}${(s.indices ?? []).map((i) => `[${p(i)}]`).join("")}.`;
    case "input": return `Ask the user for ${s.inputType === "text" ? "text" : s.inputType === "integer" ? "a whole number" : "a number"} and store it in ${s.variable}.`;
    case "output": return s.values.length ? `Show ${s.values.map((v) => p(v)).join(", then ")} on the screen.` : "Show an empty line.";
    case "if": return `Check whether ${p(s.condition)} is true. ${s.else.length ? "Each answer has its own steps." : "Do the extra steps only when it is true."}`;
    case "while": return `Repeat the body for as long as ${p(s.condition)} is true. The condition is checked before every repetition.`;
    case "for": return `Count with ${s.variable} from ${p(s.start)} ${s.inclusive ? `to ${p(s.stop)}` : `up to, but not including, ${p(s.stop)}`}${s.step.k === "num" && s.step.v === 1 ? "" : ` in steps of ${p(s.step)}`}, repeating the body each time.`;
    case "forEach": return `Take each item of ${p(s.iterable)} in order, name it ${s.variable}, and run the body.`;
    case "call": return `Run the function ${s.name}${s.args.length ? ` with ${s.args.map((v) => p(v)).join(", ")}` : ""}${s.assignTo ? ` and store what it returns in ${s.assignTo}` : ""}.`;
    case "return": return s.value ? `Leave the function and give back ${p(s.value)}.` : "Leave the function.";
    case "break": return "Leave the loop immediately.";
    case "continue": return "Skip the rest of this repetition and go back to the loop.";
    case "arrayOp": {
      const v = s.value && p(s.value), i = s.index && p(s.index);
      return {
        append: `Add ${v} to the end of ${s.array}.`, insert: `Insert ${v} into ${s.array} at position ${i}.`, remove: `Remove the first ${v} from ${s.array}.`,
        pop: `Take the ${i ? `item at position ${i}` : "last item"} out of ${s.array}${s.assignTo ? ` and store it in ${s.assignTo}` : ""}.`,
        sort: `Put ${s.array} in ascending order.`, reverse: `Reverse the order of ${s.array}.`,
      }[s.op];
    }
  }
}
export interface Explanation { nodeId: string; depth: number; text: string }
export function explainProgram(p: Program): Explanation[] {
  const out: Explanation[] = [];
  const visit = (stmts: Stmt[], depth: number) => stmts.forEach((s) => { out.push({ nodeId: s.id, depth, text: explainStatement(s) }); blocksOf(s).forEach((b) => visit(b, depth + 1)); });
  p.functions.forEach((f: FunctionDef) => {
    out.push({ nodeId: f.id, depth: 0, text: `Define the function ${f.name}${f.params.length ? `, which receives ${f.params.join(", ")}` : ""}.` });
    visit(f.body, 1);
  });
  visit(p.body, 0);
  return out;
}
