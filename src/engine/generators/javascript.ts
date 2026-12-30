import { printExpr } from "../ir/expression";
import type { Expr, Program, Stmt } from "../ir/types";
import { exprVars, mutatedIn } from "../ir/walk";
import { declarationPlan, type GeneratedCode, inputPrompt, type Scope, scopesOf, Writer } from "./analysis";

export const JS_ASCENDING = "(a, b) => (a > b ? 1 : a < b ? -1 : 0)";

export function generateJavaScript(p: Program): GeneratedCode {
  const w = new Writer("  ");
  const pr = (e: Expr) => printExpr(e, "javascript");
  const used = new Set(JSON.stringify(p).match(/[A-Za-z_]\w*/g) ?? []);
  const temp = (base: string) => { let n = base, i = 2; while (used.has(n)) n = base + i++; used.add(n); return n; };

  const emitScope = (scope: Scope) => {
    const plan = declarationPlan(p, scope);
    const decl = (s: Stmt) => (plan.inline.has(s.id) ? `${plan.inline.get(s.id)} ` : "");
    const emit = (stmts: Stmt[]) => {
      const body = (b: Stmt[]) => w.block(() => emit(b));
      const ifChain = (s: Extract<Stmt, { type: "if" }>, kw: string) => {
        if (!s.then.length && s.else.length) { w.add(`${kw}if (${pr({ k: "not", e: s.condition })}) {`, s.id); body(s.else); w.add("}"); return; }
        w.add(`${kw}if (${pr(s.condition)}) {`, s.id);
        body(s.then);
        const only = s.else[0];
        if (s.else.length === 1 && only.type === "if") ifChain(only, "} else ");
        else if (s.else.length) { w.add("} else {", s.id); body(s.else); w.add("}"); } else w.add("}");
      };
      for (const s of stmts) {
        switch (s.type) {
          case "assignment": w.add(`${decl(s)}${s.variable}${(s.indices ?? []).map((i) => `[${i.k === "num" && i.v < 0 ? `${s.variable}.length - ${-i.v}` : pr(i)}]`).join("")} = ${pr(s.value)};`, s.id); break;
          case "input": {
            const call = `prompt(${pr(inputPrompt(s.variable, s.prompt))})`;
            w.add(`${decl(s)}${s.variable} = ${s.inputType === "text" ? call : s.inputType === "number" ? `Number(${call})` : `parseInt(${call}, 10)`};`, s.id); break;
          }
          case "output": w.add(`console.log(${s.values.map(pr).join(", ")});`, s.id); break;
          case "if": ifChain(s, ""); break;
          case "while": w.add(`while (${pr(s.condition)}) {`, s.id); body(s.body); w.add("}"); break;
          case "for": {
            const simple = plan.simpleLoops.has(s.variable);
            const v = simple ? s.variable : temp(`${s.variable}Next`);
            const changed = mutatedIn(s.body);
            const fixed = (e: Expr, name: string) => {
              if (![...exprVars(e)].some((x) => changed.has(x) || x === s.variable)) return e;
              const t = temp(name); w.add(`const ${t} = ${pr(e)};`, s.id); return { k: "var", name: t } as Expr;
            };
            const stop = fixed(s.stop, `${s.variable}Stop`), step = fixed(s.step, `${s.variable}Step`);
            const k = step.k === "num" ? step.v : null;
            const cmp = (op: string) => `${v} ${op}${s.inclusive ? "=" : ""} ${pr(stop)}`;
            const test = k === null ? `${pr(step)} > 0 ? ${cmp("<")} : ${cmp(">")}` : cmp(k > 0 ? "<" : ">");
            const inc = k === 1 ? `${v}++` : k === -1 ? `${v}--` : k !== null && k < 0 ? `${v} -= ${-k}` : `${v} += ${pr(step)}`;
            w.add(`for (let ${v} = ${pr(s.start)}; ${test}; ${inc}) {`, s.id);
            if (!simple) w.block(() => w.add(`${s.variable} = ${v};`, s.id));
            body(s.body); w.add("}"); break;
          }
          case "forEach": w.add(`for (${plan.simpleLoops.has(s.variable) ? "const " : ""}${s.variable} of ${pr(s.iterable)}) {`, s.id); body(s.body); w.add("}"); break;
          case "call": w.add(`${s.assignTo ? `${decl(s)}${s.assignTo} = ` : ""}${pr({ k: "call", name: s.name, args: s.args })};`, s.id); break;
          case "return": w.add(s.value ? `return ${pr(s.value)};` : "return;", s.id); break;
          case "break": case "continue": w.add(`${s.type};`, s.id); break;
          case "arrayOp": {
            const a = s.array, v = s.value && pr(s.value), to = s.assignTo ? `${decl(s)}${s.assignTo} = ` : "";
            const code = {
              append: () => `${a}.push(${v})`, insert: () => `${a}.splice(${pr(s.index!)}, 0, ${v})`,
              remove: () => `${a}.splice(${a}.indexOf(${v}), 1)`,
              pop: () => `${to}${s.index ? `${a}.splice(${pr(s.index)}, 1)[0]` : `${a}.pop()`}`,
              sort: () => `${a}.sort(${JS_ASCENDING})`, reverse: () => `${a}.reverse()`,
            }[s.op]();
            w.add(`${code};`, s.id);
          }
        }
      }
    };
    if (plan.hoisted.length) w.add(`let ${plan.hoisted.join(", ")};`);
    emit(scope.body);
  };
  const [main, ...fns] = scopesOf(p);
  for (const s of fns) {
    w.add(`function ${s.fn!.name}(${s.fn!.params.join(", ")}) {`, s.fn!.id);
    w.block(() => emitScope(s));
    w.add("}");
    w.add("");
  }
  emitScope(main);
  return w.done();
}
