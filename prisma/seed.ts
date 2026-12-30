import path from "node:path";
import { randomBytes, scryptSync } from "node:crypto";
import { type Prisma, PrismaClient } from "@prisma/client";
import { loadPyodide } from "pyodide";
import { pythonAstToProgram } from "../src/engine/parsers/python";
import { PYTHON_AST_SCRIPT } from "../src/engine/parsers/python-script";
import { checkRequired, compileSource, expectedOutput, predictQuestions } from "../src/features/missions/compile";
import { ACHIEVEMENTS } from "../src/features/gamification/rules";
import { sameOutput } from "../src/engine/learning/grading";
import { runProgram } from "../src/engine/interpreters/interpreter";
import { LEVELS_1_4 } from "./content/levels-1-4";
import { LEVELS_5_8 } from "./content/levels-5-8";

const db = new PrismaClient();
const json = (v: unknown) => v as Prisma.InputJsonValue;

async function main() {
  const py = await loadPyodide({ indexURL: path.join(process.cwd(), "node_modules", "pyodide") });
  py.runPython(PYTHON_AST_SCRIPT);
  const parse = py.globals.get("__cf_parse") as (s: string) => string;
  const parsePython = async (s: string) => pythonAstToProgram(JSON.parse(parse(s)));

  for (const [position, a] of ACHIEVEMENTS.entries()) {
    const data = { title: a.title, description: a.description, icon: a.icon, position };
    await db.achievement.upsert({ where: { id: a.id }, create: { id: a.id, ...data }, update: data });
  }
  for (const [key, value] of Object.entries({ unlockThreshold: 60, registrationOpen: true, aiTutorEnabled: true }))
    await db.systemSetting.upsert({ where: { key }, create: { key, value }, update: {} });

  const course = await db.course.upsert({
    where: { slug: "programming-logic" },
    create: { slug: "programming-logic", title: "Programming Logic", description: "Eight levels from first steps to complete programs, in flowcharts, Python and JavaScript.", isDefault: true },
    update: {},
  });

  // Existing content is never overwritten because teachers may have edited it.
  const levels = [...LEVELS_1_4, ...LEVELS_5_8];
  let created = 0;
  for (const [li, l] of levels.entries()) {
    if (await db.learningLevel.findUnique({ where: { courseId_position: { courseId: course.id, position: li + 1 } } })) continue;
    const missions: Prisma.MissionCreateWithoutLevelInput[] = [];
    for (const [mi, m] of l.missions.entries()) {
      const where = `${l.title} / ${m.title}`;
      const data: Prisma.MissionCreateWithoutLevelInput = {
        position: mi + 1, title: m.title, problem: m.problem, mode: m.mode, kind: m.kind ?? "PRACTICE", difficulty: m.difficulty ?? "EASY",
        concept: m.concept, hints: m.hints ?? [], explanation: m.explanation, requiredBlocks: m.required ?? [],
      };
      if (m.python) {
        const c = await compileSource(m.python, "python", parsePython, `solution of ${where}`);
        checkRequired(c.program, m.required ?? []);
        data.solutionPython = c.python; data.solutionJavascript = c.javascript;
        const tests = (m.tests ?? [[]]).map((inputs, i) => ({ position: i + 1, name: `Test ${i + 1}`, inputs, expected: expectedOutput(c.program, inputs), hidden: i >= 3 }));
        if (m.mode === "PREDICT") {
          data.starterFlowchart = json(c.flowchart); data.starterPython = c.python; data.starterJavascript = c.javascript;
          data.tasks = { create: predictQuestions(c.program, m.tests?.[0] ?? [], m.ask ?? ["output"]).map((t, i) => ({ position: i + 1, ...t })) };
          data.testCases = { create: tests.slice(0, 1) };
        } else data.testCases = { create: tests };
        if (m.broken) {
          const b = await compileSource(m.broken, "python", parsePython, `broken program of ${where}`);
          if (tests.every((t) => { const r = runProgram(b.program, t.inputs); return !r.error && sameOutput(r.output.join("\n"), t.expected); })) throw new Error(`${where}: the broken program already passes`);
          data.starterFlowchart = json(b.flowchart); data.starterPython = b.python; data.starterJavascript = b.javascript;
        }
      }
      if (m.tasks) data.tasks = { create: m.tasks.map((t, i) => ({ position: i + 1, kind: t.kind, prompt: t.prompt, options: t.options ?? [], answer: t.answer, explanation: t.explanation })) };
      missions.push(data);
    }
    const lessons: Prisma.LessonCreateWithoutLevelInput[] = [];
    for (const [i, s] of l.lessons.entries()) {
      const content: Prisma.LessonContentCreateWithoutLessonInput[] = [];
      for (const [ci, c] of s.sections.entries()) {
        const { kind, ...body } = c;
        if (c.kind === "example") {
          const x = await compileSource(c.python, "python", parsePython, `example of ${s.title}`);
          expectedOutput(x.program, c.inputs ?? []);
          Object.assign(body, { javascript: x.javascript, flowchart: x.flowchart, inputs: c.inputs ?? [] });
        }
        content.push({ position: ci + 1, kind, body: json(body) });
      }
      lessons.push({ position: i + 1, title: s.title, summary: s.summary, minutes: s.minutes, content: { create: content } });
    }
    await db.learningLevel.create({
      data: {
        courseId: course.id, position: li + 1, title: l.title, introduction: l.introduction, objectives: l.objectives, topics: l.topics, summary: l.summary,
        lessons: { create: lessons }, missions: { create: missions },
      },
    });
    created++;
  }

  const templates: [string, string, string, string][] = [
    ["Pass or fail", "One decision with two results", "conditions", LEVELS_1_4[3].missions[0].python!],
    ["Input, process, output", "The basic pattern of most programs", "sequence", LEVELS_1_4[0].missions[3].python!],
    ["Counting loop", "Add the numbers from 1 to n", "loops", LEVELS_5_8[0].missions[1].python!],
    ["Guess until correct", "A while loop that asks again", "loops", LEVELS_5_8[0].missions[6].python!],
    ["Find the largest", "Search an array with a loop", "arrays", LEVELS_5_8[1].missions[0].python!],
    ["Reusable function", "Parameters and return values", "functions", LEVELS_5_8[1].lessons[2].sections.find((s) => s.kind === "example")!.python],
  ];
  for (const [title, description, concept, src] of templates) {
    const c = await compileSource(src, "python", parsePython), slug = title.toLowerCase().replace(/[^a-z]+/g, "-");
    const data = { title, description, concept, flowchart: json(c.flowchart), python: c.python, javascript: c.javascript };
    await db.flowchartTemplate.upsert({ where: { slug }, create: { slug, ...data }, update: data });
  }

  if (process.env.SEED_DEMO === "true") {
    if (process.env.NODE_ENV === "production") throw new Error("Demo accounts must not be created in production. Set SEED_DEMO=false.");
    if ((process.env.AUTH_PROVIDER ?? "local") !== "local") console.log("Demo accounts are skipped because Firebase manages passwords.");
    else {
      const hash = (p: string) => { const salt = randomBytes(16); return `scrypt$${salt.toString("base64")}$${scryptSync(p, salt, 64).toString("base64")}`; };
      const person = (email: string, name: string, role: "ADMIN" | "TEACHER" | "STUDENT") => db.user.upsert({
        where: { email }, update: {},
        create: { email, name, role, passwordHash: hash("codeflow-demo"), ...(role === "STUDENT" ? { studentProfile: { create: {} } } : role === "TEACHER" ? { teacherProfile: { create: { department: "Information Technology" } } } : {}) },
      });
      await person("admin@codeflow.test", "Demo Admin", "ADMIN");
      const teacher = await person("teacher@codeflow.test", "Demo Teacher", "TEACHER"), student = await person("student@codeflow.test", "Demo Student", "STUDENT");
      const cls = await db.class.upsert({ where: { joinCode: "DEMO01" }, update: {}, create: { joinCode: "DEMO01", name: "Demo class", description: "Introduction to programming", teacherId: teacher.id, courseId: course.id } });
      await db.classStudent.upsert({ where: { classId_studentId: { classId: cls.id, studentId: student.id } }, update: {}, create: { classId: cls.id, studentId: student.id } });
    }
  }
  const [m, le] = await Promise.all([db.mission.count(), db.lesson.count()]);
  console.log(`Seed complete: ${created} new level(s). The database holds ${le} lessons and ${m} missions.`);
}
main().then(() => process.exit(0), (e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
