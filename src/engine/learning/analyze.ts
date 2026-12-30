import { printExpr } from "../ir/expression";
import type { Program, Stmt } from "../ir/types";
import { blocksOf, exprVars, mutatedIn, reads, walkProgram, walkStmts, writes } from "../ir/walk";

export interface Insight { nodeId?: string; concept: string; question: string }

const hasJump = (stmts: Stmt[]): boolean => stmts.some((s) => s.type === "break" || s.type === "return" || (s.type !== "while" && s.type !== "for" && s.type !== "forEach" ? blocksOf(s).some(hasJump) : blocksOf(s).some((b) => { let r = false; walkStmts(b, (x) => { if (x.type === "return") r = true; }); return r; })));

/** Finds likely logic mistakes and phrases them as questions instead of answers. */
export function analyzeProgram(p: Program): Insight[] {
  const out: Insight[] = [];
  const allReads = new Set<string>();
  let outputs = 0;
  walkProgram(p, (s) => { reads(s).forEach((v) => allReads.add(v)); if (s.type === "output") outputs++; });
  walkProgram(p, (s) => {
    if (s.type === "while" && !hasJump(s.body)) {
      const vars = exprVars(s.condition), changed = mutatedIn(s.body);
      let calls = false;
      walkStmts(s.body, (x) => { if (x.type === "call") calls = true; });
      if (![...vars].some((v) => changed.has(v)) && !calls)
        out.push({ nodeId: s.id, concept: "loops", question: vars.size ? `Let's inspect the loop ${printExpr(s.condition)}. Which block inside the loop changes ${[...vars].join(" or ")}?` : "This loop's condition never changes. What should make it stop?" });
    }
    if (s.type === "if" && s.then.length + s.else.length === 0) out.push({ nodeId: s.id, concept: "conditions", question: `Both answers of ${printExpr(s.condition)} do the same thing. What should be different when it is TRUE?` });
    if ((s.type === "if" || s.type === "while") && exprVars(s.condition).size === 0 && s.type === "if") out.push({ nodeId: s.id, concept: "conditions", question: `${printExpr(s.condition)} always has the same answer. Which variable should it check?` });
    const w = writes(s);
    if (w && !allReads.has(w) && s.type !== "for" && s.type !== "forEach" && s.type !== "call")
      out.push({ nodeId: s.id, concept: "variables", question: `The value of ${w} is stored but never used. Where should it be used?` });
  });
  if (!outputs) out.push({ concept: "output", question: "The program never shows a result. Which value should the user see at the end?" });
  return out;
}
