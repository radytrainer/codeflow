import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { LEVELS_1_4 } from "../../prisma/content/levels-1-4";
import * as rest from "../../prisma/content/levels-5-8";
import { BLOCKS, blockText } from "@/components/flowchart/block-meta";
import { NODE_LABELS } from "@/engine/flowchart/types";
import { type ExecEvent, type InputRequest, interpret } from "@/engine/interpreters/interpreter";
import { explainProgram } from "@/engine/learning/explain";
import { narrate, statementsById } from "@/engine/learning/narrate";
import { ACHIEVEMENTS, DAILY, XP_LABELS } from "@/features/gamification/rules";
import { preferredLocale, translator } from "@/lib/i18n/core";
import { content } from "@/lib/i18n/km/content";
import { sentences } from "@/lib/i18n/km/sentences";
import { ui } from "@/lib/i18n/km/ui";
import { fromJs } from "./helpers";

const tr = translator({ texts: ui, sentences }), khmer = /[\u1780-\u17ff]/, holes = (s: string) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join();
const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const p = path.join(dir, e.name); return e.isDirectory() ? files(p) : /\.tsx?$/.test(p) ? [p.replace(/\\/g, "/")] : []; });
function visit(file: string, fn: (n: ts.Node) => void) { const walk = (n: ts.Node) => { fn(n); ts.forEachChild(n, walk); }; walk(ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS)); }
/** The texts an argument can be. Values inside a template become a sample value. */
function texts(a: ts.Node | undefined): string[] {
  if (!a) return [];
  if (ts.isStringLiteralLike(a)) return [a.text];
  if (ts.isParenthesizedExpression(a)) return texts(a.expression);
  if (ts.isConditionalExpression(a)) return [...texts(a.whenTrue), ...texts(a.whenFalse)];
  if (ts.isBinaryExpression(a)) return [...texts(a.left), ...texts(a.right)];
  if (ts.isTemplateExpression(a)) return a.templateSpans.reduce((all, s) => { const inside = texts(s.expression), values = inside.length ? inside : [/\bwhat\b/.test(s.expression.getText()) ? "variable" : "7"]; return all.flatMap((x) => values.map((v) => x + v + s.literal.text)); }, [a.head.text]);
  return [];
}

describe("choice of language", () => {
  it("follows the order of the browser", () => {
    expect(preferredLocale("km-KH,km;q=0.9,en;q=0.8")).toBe("km"); expect(preferredLocale("en-US,en;q=0.9,km;q=0.8")).toBe("en"); expect(preferredLocale("fr,km;q=0.4,en;q=0.7")).toBe("en");
    expect(preferredLocale("fr-FR")).toBe("en"); expect(preferredLocale(null)).toBe("en"); expect(preferredLocale("km;q=0,en")).toBe("en");
  });
});
describe("translator", () => {
  it("fills in values and keeps unknown text", () => {
    expect(tr("{n} of {n2}", { n: 2, n2: 5 })).toBe("2 ក្នុងចំណោម 5"); expect(tr("Written by a teacher")).toBe("Written by a teacher"); expect(translator(null)("Hi {name}", { name: "Dara" })).toBe("Hi Dara");
  });
  it("recognises finished sentences", () => {
    expect(tr("a was 5. Now it is 10.")).toBe("a ពីមុនគឺ 5។ ឥឡូវនេះគឺ 10។"); expect(tr("This mission needs a While loop block.")).toBe("បេសកកម្មនេះត្រូវការប្លុក រង្វិលជុំ While។"); expect(tr("12 Dec 2026, 14:05")).toBe("12 ធ្នូ 2026, 14:05");
  });
  it("does not change code or values", () => {
    for (const s of ['x = "take last from y"', 'x = "3 from 1 to 2"', "total = total + 1", "n[0] = 5"]) expect(tr(s)).toBe(s);
    expect(tr('a was "x from 1 to 2". Now it is 3.')).toContain('"x from 1 to 2"');
  });
  it("tells two meanings of a word apart", () => {
    expect(translator(null)("Continue§button")).toBe("Continue"); expect(tr("Continue§button")).toBe("បន្ត"); expect(tr("Continue")).toBe("បន្ត (Continue)"); expect(tr("Unknown§button")).toBe("Unknown");
  });
});
describe("Khmer texts", () => {
  it("cover every text of the interface", () => {
    const missing: string[] = [];
    for (const f of files("src").filter((x) => !x.includes("/i18n/"))) visit(f, (n) => { if (ts.isCallExpression(n) && /^(tr|browserTr|pageMeta|trRef\.current)$/.test(n.expression.getText())) for (const k of texts(n.arguments[0])) if (/[A-Za-z]/.test(k) && !Object.hasOwn(ui, k) && !Object.hasOwn(sentences, k)) missing.push(`${f}: ${k}`); });
    expect(missing).toEqual([]);
  });
  it("cover words that are kept in lists", () => {
    const words = [...Object.values(NODE_LABELS), ...Object.values(BLOCKS).flatMap((b) => [b.group, b.help]), ...Object.values(XP_LABELS), ...ACHIEVEMENTS.flatMap((a) => [a.title, a.description]), ...DAILY.map((d) => d.title)];
    // Constant tables in the components: { KEY: "Text" } and [["Text", ...]].
    for (const [f, names] of [["src/components/mission/labels.tsx", /_NAMES|DIFFICULTY/], ["src/components/dashboard/level-path.tsx", /TEXT/], ["src/components/layout/public-shell.tsx", /LINKS/], ["src/components/dashboard/mode-art.tsx", /MODES/], ["src/components/mission/tutor-panel.tsx", /ASK/], ["src/components/debugger/debugger.tsx", /STATUS/], ["src/hooks/use-program-run.ts", /SPEEDS/], ["src/components/layout/auth-forms.tsx", /ERRORS/], ["src/engine/learning/grading.ts", /BLOCK_NAMES/], ["src/app/(public)/features/page.tsx", /GROUPS/], ["src/app/(public)/about/page.tsx", /VALUES|DATA/]] as [string, RegExp][])
      visit(f, (n) => { if (ts.isVariableDeclaration(n) && names.test(n.name.getText()) && n.initializer) { const look = (x: ts.Node) => { if (ts.isStringLiteralLike(x) && /^[A-Z][a-z]/.test(x.text)) words.push(x.text); ts.forEachChild(x, look); }; look(n.initializer); } });
    expect([...new Set(words)].filter((w) => !khmer.test(tr(w)) && !["Python", "JavaScript", "GitBranch"].includes(w))).toEqual([]);
  });
  it("cover every message of the engine and the student services", () => {
    const missing: string[] = [], skip = /analytics|teacher|admin|missions\/(editor|service|compile)|generators|python-script/;
    for (const f of files("src/engine").concat(files("src/features"), files("src/lib/server"), files("src/app/api")).filter((x) => !skip.test(x))) visit(f, (n) => {
      if (!((ts.isNewExpression(n) || ts.isCallExpression(n)) && /^(RuntimeProblem|ExpressionError|AppError|Unsupported|err|bad|fail|warn)$/.test(n.expression.getText()))) return;
      for (const a of n.arguments ?? []) for (const s of texts(a)) if (/^\S+.* .*[a-z]/.test(s) && !khmer.test(tr(s))) missing.push(`${f}: ${s}`);
    });
    expect(missing).toEqual([]);
  });
  it("keep the same values as the English text", () => {
    for (const [k, v] of Object.entries({ ...ui, ...sentences })) if (!k.startsWith("{field}")) expect(holes(v), k).toBe(holes(k));
  });
  it("cover the whole course", () => {
    const missing: string[] = [], code = /^[\W\d]*$|^[\w.]+\(.*\)$|[=<>*]|^\S+$|^\d|^(If \/ Else|Else If)$/, need = (...x: (string | undefined)[]) => x.forEach((s) => { if (s && !Object.hasOwn(content, s) && !code.test(s)) missing.push(s); });
    for (const l of [...LEVELS_1_4, ...(Object.values(rest).find(Array.isArray) as typeof LEVELS_1_4)]) {
      need(l.title, l.introduction, ...l.objectives, ...l.topics, l.summary);
      for (const x of l.lessons) { need(x.title, x.summary); for (const s of x.sections) { if (s.kind === "text") need(s.title, s.text); if (s.kind === "example") need(s.title, s.note); if (s.kind === "quiz") need(s.question, s.explain); if (s.kind === "order") need(s.prompt); } }
      for (const m of l.missions) { need(m.title, m.problem, ...(m.hints ?? []), m.explanation); for (const t of m.tasks ?? []) need(t.prompt, t.explanation); }
    }
    expect(missing).toEqual([]);
  });
});
describe("explanations in Khmer", () => {
  const SAMPLES: [string, string[]][] = [
    ['const n = Number(prompt("n"));\nlet t = 0;\nfor (let i = 1; i <= n; i += 2) { t = t + i; }\nfor (let i = 5; i > 0; i--) { if (i === 3) { continue; } if (i === 1) { break; } }\nconsole.log(t, n);\nconsole.log();', ["4"]],
    ['const name = prompt("name");\nlet a = [3, 1];\na.push(5);\na.splice(1, 0, 4);\nlet x = a.pop();\na.sort((a, b) => a - b);\na.reverse();\nfor (const v of a) { console.log(v); }\na[0] = 9;\nlet k = 2;\nwhile (k > 0) { k = k - 1; }\nif (k === 0) { console.log(name); } else { console.log("no"); }', ["Dara"]],
    ['function add(a, b) { return a + b; }\nfunction hi() { console.log("hi"); return; }\nfunction sq(n) { return n * n; }\nhi();\nconst r = add(1, 2);\nconst q = sq(r);\nconsole.log(q);', []],
  ];
  it.each(SAMPLES)("explains every step of program %#", (src, inputs) => {
    const p = fromJs(src), by = statementsById(p), events: ExecEvent[] = [], bad: string[] = [], g = interpret(p), given = [...inputs];
    const check = (s: string) => { if (!khmer.test(tr(s))) bad.push(s); };
    explainProgram(p).forEach((e) => check(e.text));
    for (let r = g.next(); !r.done;) {
      const ask = r.value.kind === "need-input" ? (r.value as InputRequest) : null;
      if (!ask) events.push(r.value as ExecEvent);
      check(narrate(by, events, events.length - 1, ask)!.text);
      r = ask ? g.next(given.shift() ?? "") : g.next();
    }
    expect(bad).toEqual([]);
  });
  it("translates block texts", () => {
    const say = (t: Parameters<typeof blockText>[0], d: Record<string, unknown>) => tr(blockText(t, d as never));
    expect(say("input", { variable: "a", inputType: "integer" })).toBe("a (ចំនួនគត់)"); expect(say("for", { variable: "i", start: "1", stop: "n", inclusive: false, step: "2" })).toBe("i ពី 1 ដល់មុន n ម្តង 2"); expect(say("array", { op: "pop", array: "a", assignTo: "x" })).toBe("x = យកធាតុចុងក្រោយពី a");
  });
});
