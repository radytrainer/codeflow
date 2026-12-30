import { printExpr } from "../ir/expression";
import type { Expr, Program, Stmt } from "../ir/types";
import { ownExprs, walkExpr, walkProgram } from "../ir/walk";
import { type GeneratedCode, inputPrompt, integerAnalysis, rangeEnd, Writer } from "./analysis";

export function generatePython(p: Program): GeneratedCode {
  const w = new Writer("    ");
  const ints = integerAnalysis(p);
  let needsMath = false;
  walkProgram(p, (s) => ownExprs(s).forEach((e) => walkExpr(e, (x) => { if (x.k === "call" && ["sqrt", "floor", "ceil"].includes(x.name)) needsMath = true; })));

  const emit = (stmts: Stmt[], fn: string | null) => {
    const isInt = ints(fn);
    const pr = (e: Expr) => printExpr(e, { d: "python", intVars: isInt });
    const whole = (e: Expr) => (isInt(e) ? pr(e) : `int(${pr(e)})`);
    const body = (b: Stmt[], id: string) => w.block(() => (b.length ? emit(b, fn) : w.add("pass", id)));
    const ifChain = (s: Extract<Stmt, { type: "if" }>, kw: string) => {
      if (!s.then.length && s.else.length) { w.add(`${kw} ${pr({ k: "not", e: s.condition })}:`, s.id); return body(s.else, s.id); }
      w.add(`${kw} ${pr(s.condition)}:`, s.id);
      body(s.then, s.id);
      const only = s.else[0];
      if (s.else.length === 1 && only.type === "if") ifChain(only, "elif");
      else if (s.else.length) { w.add("else:", s.id); body(s.else, s.id); }
    };
    for (const s of stmts) {
      switch (s.type) {
        case "assignment": w.add(`${s.variable}${(s.indices ?? []).map((i) => `[${whole(i)}]`).join("")} = ${pr(s.value)}`, s.id); break;
        case "input": {
          const call = `input(${pr(inputPrompt(s.variable, s.prompt))})`;
          w.add(`${s.variable} = ${s.inputType === "text" ? call : `${s.inputType === "number" ? "float" : "int"}(${call})`}`, s.id); break;
        }
        case "output": w.add(`print(${s.values.map(pr).join(", ")})`, s.id); break;
        case "if": ifChain(s, "if"); break;
        case "while": w.add(`while ${pr(s.condition)}:`, s.id); body(s.body, s.id); break;
        case "for": {
          const constStep = s.step.k === "num" ? s.step.v : null;
          let args: string;
          if (constStep !== null) {
            const end = whole(rangeEnd(s.stop, s.inclusive, constStep < 0));
            args = constStep === 1 ? (s.start.k === "num" && s.start.v === 0 ? end : `${whole(s.start)}, ${end}`) : `${whole(s.start)}, ${end}, ${whole(s.step)}`;
          } else {
            const st = whole(s.step);
            args = `${whole(s.start)}, ${whole(s.stop)}${s.inclusive ? ` + (1 if ${st} > 0 else -1)` : ""}, ${st}`;
          }
          w.add(`for ${s.variable} in range(${args}):`, s.id); body(s.body, s.id); break;
        }
        case "forEach": w.add(`for ${s.variable} in ${pr(s.iterable)}:`, s.id); body(s.body, s.id); break;
        case "call": w.add(`${s.assignTo ? `${s.assignTo} = ` : ""}${pr({ k: "call", name: s.name, args: s.args })}`, s.id); break;
        case "return": w.add(s.value ? `return ${pr(s.value)}` : "return", s.id); break;
        case "break": case "continue": w.add(s.type, s.id); break;
        case "arrayOp": {
          const a = s.array, v = s.value && pr(s.value);
          if (s.op === "append" || s.op === "remove") w.add(`${a}.${s.op}(${v})`, s.id);
          else if (s.op === "insert") w.add(`${a}.insert(${whole(s.index!)}, ${v})`, s.id);
          else if (s.op === "pop") w.add(`${s.assignTo ? `${s.assignTo} = ` : ""}${a}.pop(${s.index ? whole(s.index) : ""})`, s.id);
          else w.add(`${a}.${s.op}()`, s.id);
        }
      }
    }
  };
  if (needsMath) { w.add("import math"); w.add(""); }
  for (const f of p.functions) {
    w.add(`def ${f.name}(${f.params.join(", ")}):`, f.id);
    w.block(() => (f.body.length ? emit(f.body, f.name) : w.add("pass", f.id)));
    w.add("");
  }
  emit(p.body, null);
  return w.done();
}
