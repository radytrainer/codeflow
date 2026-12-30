import { describe, expect, it } from "vitest";
import { autoArrange, programToFlowchart } from "@/engine/flowchart/from-ir";
import { flowchartToProgram } from "@/engine/flowchart/to-ir";
import { connectionProblem, emptyFlowchart, type Flowchart, flowchartSchema, type FlowNodeType } from "@/engine/flowchart/types";
import { interpret, runProgram } from "@/engine/interpreters/interpreter";
import { parseExpression, printExpr } from "@/engine/ir/expression";
import { deserializeProgram, serializeProgram } from "@/engine/ir/schema";
import { analyzeProgram } from "@/engine/learning/analyze";
import { gradeProgram, sameOutput } from "@/engine/learning/grading";
import { javascriptToProgram } from "@/engine/parsers/javascript";
import { fromJs, fromPy, generateJavaScript, generatePython, parsePy, runJs, runPy } from "./helpers";

const CORPUS: Record<string, { py: string; inputs?: string[] }> = {
  passFail: { py: 'score = float(input("Enter score: "))\nif score >= 50:\n    print("PASS")\nelse:\n    print("FAIL")\n', inputs: ["75"] },
  elif: { py: 's = int(input())\nif s >= 90:\n    g = "A"\nelif s >= 80:\n    g = "B"\nelif s >= 50 and not s == 60:\n    g = "C"\nelse:\n    g = "F"\nprint("Grade", g)\n', inputs: ["82"] },
  nested: { py: "a = 5\nb = 7\nif a > 3:\n    if b > 10:\n        print('x')\n    else:\n        if a == 5:\n            print('y')\n    print('after')\nelse:\n    print('z')\nprint('end')\n" },
  whileSum: { py: "i = 1\ntotal = 0\nwhile i <= 10:\n    total += i\n    i += 1\nprint(total)\n" },
  breakContinue: { py: "for i in range(1, 20):\n    if i % 2 == 0:\n        continue\n    if i > 9:\n        break\n    print(i)\nprint('done')\n" },
  whileTrue: { py: "n = 0\nwhile True:\n    n += 1\n    if n == 4:\n        break\n    else:\n        print(n)\nprint('n', n)\n" },
  pattern: { py: 'n = int(input())\nfor i in range(1, n + 1):\n    line = ""\n    for j in range(i):\n        line = line + "* "\n    print(line)\nprint("=" * 5)\n', inputs: ["4"] },
  down: { py: "for i in range(10, 0, -3):\n    print(i)\nprint(i)\n" },
  loopVarChanged: { py: "for i in range(3):\n    i = i * 10\n    print(i)\nprint(i)\n" },
  stopChanges: { py: "n = 3\nfor i in range(n):\n    n = n + 1\n    print(i, n)\n" },
  functions: { py: "def add(a, b):\n    return a + b\ndef fact(n):\n    if n <= 1:\n        return 1\n    return n * fact(n - 1)\ndef show(x):\n    print('value', x)\nr = add(2, 3)\nshow(r)\nprint(fact(6), add(add(1, 2), 3))\n" },
  branchReturn: { py: "def f(x):\n    if x > 0:\n        return 'pos'\n    else:\n        y = x * 2\n    y = y + 1\n    return y\nprint(f(1), f(-4))\n" },
  globals: { py: "rate = 2\ndef conv(x):\n    y = x * rate\n    return y\nprint(conv(5))\n" },
  arrays: { py: "a = [5, 3, 9]\na.append(1)\na.insert(1, 7)\na.remove(3)\nx = a.pop()\ny = a.pop(0)\na[0] = 100\na.sort()\nprint(a, x, y, len(a), max(a), min(a), sum(a), a[-1])\na.reverse()\nfor v in a:\n    print(v)\nif 9 in a and 4 not in a:\n    print('found')\n" },
  matrix: { py: "m = [[1, 2], [3, 4]]\nm[1][0] = 9\nfor r in range(2):\n    for c in range(2):\n        print(m[r][c])\n" },
  text: { py: 'name = input()\nn = 3\nprint(f"Hi {name}! {n + 1} {{ok}}")\nprint("Total: " + str(n * 2))\nprint(name.upper(), name.lower(), len(name), name[0])\nprint("quote \\" and \\\\ tab\\t.")\n', inputs: ["Dara"] },
  math: { py: "import math\nprint(7 // 2, 2 ** 3 ** 2, (-2) ** 2, -2 ** 2, 7 % 3, (1 + 2) * 3 - 4 / (1 + 1))\nprint(math.sqrt(16), math.floor(2.7), math.ceil(2.1), round(3.14159, 2), abs(-4), int('12') + 1, float('2.5'))\nprint(1 - (2 - 3), 8 / (4 / 2), not (1 < 2 or 3 > 4))\nx = 5\nprint(1 < x < 10)\n" },
  floatRange: { py: 'n = float(input())\nfor i in range(1, int(n) + 1):\n    print(i)\n', inputs: ["3"] },
  scoped: { py: "for k in range(2):\n    if k == 0:\n        msg = 'a'\n    print(msg)\nprint(msg)\n" },
  loopTail: { py: "i = 0\nwhile i < 6:\n    i += 1\n    if i == 2:\n        print('two')\n    elif i == 4:\n        continue\n    else:\n        print('other')\n" },
  empty: { py: "x = 1\nif x == 2:\n    pass\nelse:\n    print('no')\nprint()\nprint('z')\n" },
};

describe("language conversions agree with real Python and JavaScript", () => {
  it.each(Object.entries(CORPUS))("%s", async (_name, { py, inputs = [] }) => {
    const truth = await runPy(py, inputs);
    const ir = await fromPy(py);
    const chart = programToFlowchart(ir);
    expect(() => flowchartSchema.parse(chart)).not.toThrow();
    const back = flowchartToProgram(chart);
    expect(back.issues).toEqual([]);
    const js = generateJavaScript(back.program!).code;
    const viaJs = fromJs(js);
    for (const p of [ir, back.program!, deserializeProgram(serializeProgram(ir)), viaJs]) {
      const r = runProgram(p, inputs);
      expect(r.error).toBeUndefined();
      expect(sameOutput(r.output.join("\n"), truth), `${r.output.join("\n")}\n---\n${truth}`).toBe(true);
    }
    const jsOut = runJs(js, inputs);
    expect(sameOutput(jsOut, truth), `${js}\n${jsOut}\n---\n${truth}`).toBe(true);
    for (const p of [back.program!, viaJs]) {
      const code = generatePython(p).code, out = await runPy(code, inputs);
      expect(sameOutput(out, truth), `${code}\n${out}`).toBe(true);
    }
  });
});

describe("generators", () => {
  it("creates readable Python and JavaScript", async () => {
    const p = await fromPy(CORPUS.passFail.py);
    expect(generatePython(p).code).toBe(CORPUS.passFail.py);
    expect(generateJavaScript(p).code).toBe('const score = Number(prompt("Enter score: "));\nif (score >= 50) {\n  console.log("PASS");\n} else {\n  console.log("FAIL");\n}\n');
  });
  it("converts non-integer loop limits for Python and maps lines to blocks", () => {
    const p = fromJs('const n = Number(prompt("n"));\nfor (let i = 1; i <= n; i++) { console.log(i); }');
    const g = generatePython(p);
    expect(g.code).toContain("range(1, int(n + 1))");
    expect(g.lineMap.length).toBe(g.code.trimEnd().split("\n").length);
    expect(generateJavaScript(p).code).toContain("i <= n");
  });
  it("keeps elif chains and is deterministic", async () => {
    const p = await fromPy(CORPUS.elif.py);
    expect(generatePython(p).code).toContain("elif s >= 80:");
    expect(generatePython(p)).toEqual(generatePython(p));
  });
});

describe("expressions", () => {
  it.each([["1 + 2 * 3", 7], ["(1 + 2) * 3", 9], ["10 // 3", 3], ["-7 % 3", 2], ["2 ** 3", 8], ["len([1,2,3])", 3], ["true && !false", true], ["3 > 2 and 2 > 5", false], ["'a' + 'b'", "ab"], ["`x${1+1}`", "x2"], ["null == null", true]])("%s", (src, want) => {
    const r = runProgram({ version: 1, startId: "s", endId: "e", functions: [], body: [{ type: "output", id: "o", values: [parseExpression(src)] }] }, []);
    expect(r.output[0]).toBe(String(want));
    expect(printExpr(parseExpression(printExpr(parseExpression(src))))).toBe(printExpr(parseExpression(src)));
  });
  it.each(["", "1 +", "a b", "(1", '"open', "x = 5", "1abc", "and 3"])("rejects %j", (src) => { expect(() => parseExpression(src)).toThrow(); });
});

const chart = (nodes: [string, FlowNodeType, Record<string, string | boolean>?][], edges: string[]): Flowchart => ({
  version: 1,
  nodes: nodes.map(([id, type, data = {}]) => ({ id, type, data, position: { x: 0, y: 0 } })),
  edges: edges.map((e) => { const [s, target] = e.split(">"), [source, sourceHandle = "out"] = s.split(":"); return { id: e, source, sourceHandle, target }; }),
});
const SE: [string, FlowNodeType][] = [["s", "start"], ["e", "end"]];
const errors = (c: Flowchart) => flowchartToProgram(c).issues.map((i) => i.message).join(" | ");

describe("flowchart structure", () => {
  it("reports missing connections, bad nodes and expressions", () => {
    expect(errors(emptyFlowchart())).toMatch(/not connected/);
    expect(errors(chart([["s", "start"]], []))).toMatch(/End block/);
    expect(errors(chart([...SE, ["p", "process", { variable: "1x", expression: "2" }]], ["s>p", "p>e"]))).toMatch(/not a valid variable/);
    expect(errors(chart([...SE, ["p", "process", { variable: "x", expression: "2 +" }]], ["s>p", "p>e"]))).toMatch(/not finished/);
    expect(errors(chart([...SE, ["o", "output", { expression: "score" }]], ["s>o", "o>e"]))).toMatch(/never receives a value/);
    expect(errors(chart([...SE, ["d", "decision", { condition: "1 < 2" }]], ["s>d", "d:true>e"]))).toMatch(/FALSE branch/);
    expect(errors(chart([...SE, ["p", "process", { variable: "class", expression: "2" }]], ["s>p", "p>e"]))).toMatch(/reserved/);
    expect(errors(chart([...SE, ["b", "break"]], ["s>b"]))).toMatch(/inside a loop/);
  });
  it("understands a decision that loops back as a while loop", () => {
    const c = chart([...SE, ["a", "process", { variable: "x", expression: "1" }], ["d", "decision", { condition: "x > 3" }], ["i", "process", { variable: "x", expression: "x + 1" }], ["o", "output", { expression: "x" }]],
      ["s>a", "a>d", "d:false>i", "i>d", "d:true>o", "o>e"]);
    const { program, issues } = flowchartToProgram(c);
    expect(issues).toEqual([]);
    expect(runProgram(program!, []).output).toEqual(["4"]);
  });
  it("refuses unstructured graphs instead of guessing", () => {
    const c = chart([...SE, ["a", "process", { variable: "x", expression: "1" }], ["d", "decision", { condition: "x > 3" }]], ["s>a", "a>d", "d:false>a", "d:true>e"]);
    expect(errors(c)).toMatch(/Two paths meet/);
    const cross = chart([...SE, ["d", "decision", { condition: "1 > 3" }], ["d2", "decision", { condition: "1 > 2" }], ["x", "output", { expression: "1" }], ["y", "output", { expression: "2" }]],
      ["s>d", "d:true>d2", "d2:true>x", "d2:false>y", "d:false>x", "x>y", "y>e"]);
    expect(flowchartToProgram(cross).program).toBeNull();
  });
  it("treats a direct connection back to the loop as continue", () => {
    const c = chart([...SE, ["f", "for", { mode: "range", variable: "i", start: "1", stop: "4", step: "1", inclusive: true }], ["d", "decision", { condition: "i == 2" }], ["o", "output", { expression: "i" }]],
      ["s>f", "f:body>d", "d:true>f", "d:false>o", "o>f", "f:done>e"]);
    expect(runProgram(flowchartToProgram(c).program!, []).output).toEqual(["1", "3", "4"]);
  });
  it("validates connections", () => {
    const c = chart([...SE, ["p", "process"], ["d", "decision"]], []);
    expect(connectionProblem(c, { source: "s", sourceHandle: "out", target: "p" })).toBeNull();
    expect(connectionProblem(c, { source: "p", sourceHandle: "out", target: "s" })).toBeTruthy();
    expect(connectionProblem(c, { source: "d", sourceHandle: "out", target: "p" })).toBeTruthy();
    expect(connectionProblem(c, { source: "p", sourceHandle: "out", target: "p" })).toBeTruthy();
  });
  it("arranges blocks without overlaps", async () => {
    for (const { py } of Object.values(CORPUS)) {
      const p = await fromPy(py), c = autoArrange(programToFlowchart(p), p);
      for (const a of c.nodes) for (const b of c.nodes)
        if (a.id < b.id) expect(Math.abs(a.position.x - b.position.x) < 208 && Math.abs(a.position.y - b.position.y) < 48, `${a.id} ${b.id}\n${py}`).toBe(false);
    }
  });
});

describe("parsers report what they cannot convert", () => {
  it.each([["x = {1: 2}", /Dictionaries/], ["class A:\n    pass", /Classes/], ["import os", /import math/], ["print('a', end='')", /Named arguments/], ["x = [i for i in range(3)]", /List comp/], ["if True print(1)", /Syntax error/], ["a, b = 1, 2", /one variable per line/], ["def f():\n    global x\n    x = 1\nf()", /global/], ["x = [1,2,3][0:2]", /Slices/], ["foo(3)", /not defined|calculates/]])("python %s", async (src, msg) => {
    const r = await parsePy(src);
    expect(r.program).toBeNull();
    expect(r.issues[0].message).toMatch(msg);
    expect(r.issues[0].line).toBeGreaterThan(0);
  });
  it.each([["const a = {b: 1};", /Objects/], ["let x = 1; if (x) { let x = 2; console.log(x); }", /declared twice/], ["do { } while (true)", /do\.\.\.while/], ["let x = ;", /Syntax error/], ["x = 5;", /Declare/], ["let t = 0; function f() { t = 1; } f();", /belongs to the main/], ["for (let i = 0; i < 5; i++) { i = i + 1; }", /while loop/], ["fetch('x');", /not defined/], ["let y = Math.random();", /random/]])("javascript %s", (src, msg) => {
    const r = javascriptToProgram(src);
    expect(r.program).toBeNull();
    expect(r.issues.map((i) => i.message).join()).toMatch(msg);
  });
  it("keeps JavaScript text and number joining correct", async () => {
    const src = 'const a = 2;\nconst b = 3;\nconsole.log(a + b + " items " + a + b);';
    const p = fromJs(src);
    expect(runProgram(p, []).output).toEqual([runJs(src, [])]);
    expect(await runPy(generatePython(p).code, [])).toBe("5 items 23");
  });
});

describe("execution", () => {
  it("emits replayable events with branches and variables", async () => {
    const p = await fromPy(CORPUS.passFail.py), gen = interpret(p), events = [];
    let r = gen.next();
    while (!r.done) { if (r.value.kind === "need-input") { r = gen.next("40"); continue; } events.push(r.value); r = gen.next(); }
    expect(events.map((e) => e.kind)).toEqual(["start", "input", "branch", "output", "end"]);
    expect(events[2]).toMatchObject({ handle: "false", vars: { score: 40 } });
  });
  it("stops infinite loops, recursion, large output and memory growth", async () => {
    expect(runProgram(await fromPy("x = 1\nwhile x > 0:\n    x += 1\n"), []).error).toMatch(/infinite loop/);
    expect(runProgram(await fromPy("def f(n):\n    return f(n + 1)\nprint(f(1))\n"), []).error).toMatch(/too many times/);
    expect(runProgram(await fromPy("s = 'abcdefghij'\nwhile True:\n    s = s + s\n"), []).error).toMatch(/too long/);
    expect(runProgram(await fromPy("while True:\n    print('hello world hello world')\n"), []).error).toBeTruthy();
    expect(runProgram(await fromPy("a = [1]\nwhile True:\n    a = [a, a]\n    print(a)\n"), []).error).toBeTruthy();
  });
  it.each([["print(1 / 0)", /divide by zero/], ["a = [1]\nprint(a[3])", /does not exist/], ["print('a' + 1)", /Cannot add/], ["t = 1\ndef f():\n    t = t + 1\n    return t\nprint(f())", /no value yet/], ["x = int(input())\nprint(x)", /not a whole number/]])("explains runtime problem in %s", async (src, msg) => {
    expect(runProgram(await fromPy(src), ["abc"]).error).toMatch(msg);
  });
});

describe("grading and hints", () => {
  it("grades by tests and required concepts", async () => {
    const tests = [{ name: "a", inputs: ["75"], expected: "PASS" }, { name: "b", inputs: ["20"], expected: "FAIL" }];
    expect(gradeProgram(await fromPy(CORPUS.passFail.py), tests, ["decision"])).toMatchObject({ passed: true, score: 100 });
    expect(gradeProgram(await fromPy("s = input()\nprint('PASS')"), tests, ["decision"])).toMatchObject({ passed: false, score: 40, missingBlocks: ["decision"] });
  });
  it("compares numbers but not different answers", () => {
    expect(sameOutput("75.0", "75")).toBe(true);
    expect(sameOutput("Total: 5.0", "Total: 5")).toBe(true);
    expect(sameOutput("5", "6")).toBe(false);
    expect(sameOutput("ab", "a b")).toBe(false);
  });
  it("asks about a loop variable that never changes", async () => {
    expect(analyzeProgram(await fromPy("i = 1\nwhile i < 5:\n    print(i)\n"))[0].question).toMatch(/Which block inside the loop changes i/);
  });
});
