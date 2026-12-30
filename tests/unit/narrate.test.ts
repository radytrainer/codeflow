import { describe, expect, it } from "vitest";
import { type ExecEvent, type InputRequest, interpret } from "@/engine/interpreters/interpreter";
import { narrate, statementsById, type Story } from "@/engine/learning/narrate";
import { fromJs } from "./helpers";

function stories(src: string, inputs: string[] = []): Story[] {
  const p = fromJs(src), by = statementsById(p), events: ExecEvent[] = [], out: Story[] = [], g = interpret(p);
  let r = g.next();
  while (!r.done) {
    if (r.value.kind === "need-input") { out.push(narrate(by, events, events.length - 1, r.value as InputRequest)!); r = g.next(inputs.shift() ?? ""); }
    else { events.push(r.value as ExecEvent); out.push(narrate(by, events, events.length - 1)!); r = g.next(); }
  }
  return out;
}
const vars = (s: Story) => Object.fromEntries(s.vars.filter((v) => v.changed).map((v) => [v.name, [v.old, v.value]]));
describe("step explanations", () => {
  it("shows the values of a decision and which arrow is followed", () => {
    const [start, set, decide, output, end] = stories('let a = 10;\nif (a >= 10) { console.log("yes"); }');
    expect(start.kind).toBe("start"); expect(set.text).toBe("Create the variable a and store 10 in it."); expect(vars(set)).toEqual({ a: [undefined, "10"] });
    expect(decide).toMatchObject({ title: "Is a >= 10\u00a0?", working: "10 >= 10", answer: "TRUE", text: "The answer is TRUE, so follow the TRUE arrow." }); expect(vars(decide)).toEqual({});
    expect(output.output).toBe("yes"); expect(end.kind).toBe("end");
  });
  it("shows the old and the new value of a variable", () => {
    const s = stories("let t = 4;\nt = t * 2 + 1;\nt = 9;");
    expect(s[2]).toMatchObject({ working: "4 * 2 + 1 = 9", text: "t was 4. Now it is 9." }); expect(vars(s[2])).toEqual({ t: ["4", "9"] });
    expect(s[3].text).toBe("t keeps the value 9."); expect(vars(s[3])).toEqual({});
  });
  it("explains loops and the wait for input", () => {
    const s = stories('const n = Number(prompt("How many? "));\nlet i = 0;\nwhile (i < n) { i = i + 1; }', ["1"]);
    expect(s[1]).toMatchObject({ kind: "waiting", title: "How many?" }); expect(s[2].text).toContain("The answer is 1.");
    expect(s.filter((x) => x.answer).map((x) => [x.working, x.answer])).toEqual([["0 < 1", "TRUE"], ["1 < 1", "FALSE"]]);
  });
  it("keeps the variables of every function call apart, also with recursion", () => {
    const s = stories("function f(n) { if (n <= 1) { return 1; } const r = f(n - 1); return n * r; }\nconst x = f(2);\nconsole.log(x);");
    const calls = s.filter((x) => x.kind === "call"); expect(calls.map(vars)).toEqual([{ n: [undefined, "2"] }, { n: [undefined, "1"] }]); expect(calls[0].text).toBe("Go into the function f. n receives 2.");
    expect(s.filter((x) => x.kind === "return").map((x) => x.working)).toEqual([undefined, "2 * 1"]);
    const set = s.filter((x) => "r" in vars(x)); expect(set).toHaveLength(1); expect(vars(set[0])).toEqual({ r: [undefined, "1"] }); expect(vars(s.at(-3)!)).toEqual({ x: [undefined, "2"] });
  });
  it("shows changed arrays and errors", () => {
    const s = stories("const a = [1, 2];\na.push(3);\na[0] = 7;\nconsole.log(a[9]);");
    expect(vars(s[2])).toEqual({ a: ["[1, 2]", "[1, 2, 3]"] }); expect(vars(s[3])).toEqual({ a: ["[1, 2, 3]", "[7, 2, 3]"] }); expect(s.at(-1)!.title).toBe("The program stopped");
  });
});
