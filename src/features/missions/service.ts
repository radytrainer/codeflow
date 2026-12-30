import "server-only";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { db } from "@/lib/database/client";
import { AppError } from "@/lib/server/errors";
import { parsePython } from "@/lib/server/python-ast";
import { checkRequired, compileSource, expectedOutput, predictQuestions } from "./compile";
import { BLOCK_NAMES } from "@/engine/learning/grading";

const text = (max: number) => z.string().trim().max(max);
export const missionInput = z.object({
  levelId: z.string().min(1), title: text(120).min(2), problem: text(4000).min(5),
  mode: z.enum(["BUILD", "CODE", "PREDICT", "DEBUG", "ASSESSMENT"]), kind: z.enum(["PRACTICE", "CHALLENGE", "ASSESSMENT"]), difficulty: z.enum(["EASY", "MEDIUM", "HARD"]),
  concept: text(40).min(2), hints: z.array(text(500).min(1)).max(6), explanation: text(2000), published: z.boolean(),
  requiredBlocks: z.array(z.string().refine((b) => b in BLOCK_NAMES, "Unknown block")).max(8),
  language: z.enum(["python", "javascript"]), solution: z.string().max(20_000), starter: z.string().max(20_000),
  tests: z.array(z.object({ inputs: z.array(z.string().max(200)).max(50), hidden: z.boolean() })).max(20),
  ask: z.array(z.string().regex(/^(output|iterations|decisions|var:[A-Za-z_]\w*)$/, "Use output, iterations, decisions or var:name")).max(6),
  tasks: z.array(z.object({ kind: z.enum(["choice", "text", "order"]), prompt: text(500).min(3), options: z.array(text(200).min(1)).max(8), answer: text(1000).min(1), explanation: text(500) })).max(20),
});
export type MissionInput = z.output<typeof missionInput>;

/** Validates teacher content by running it. Students never see a mission without a working solution. */
export async function saveMission(authorId: string, id: string | null, i: MissionInput) {
  const quiz = i.mode === "ASSESSMENT";
  const data = {
    levelId: i.levelId, title: i.title, problem: i.problem, mode: i.mode, kind: quiz ? ("ASSESSMENT" as const) : i.kind === "ASSESSMENT" ? ("PRACTICE" as const) : i.kind, difficulty: i.difficulty, concept: i.concept,
    hints: i.hints, explanation: i.explanation, published: i.published, requiredBlocks: quiz || i.mode === "PREDICT" ? [] : i.requiredBlocks,
    solutionPython: "", solutionJavascript: "", starterPython: "", starterJavascript: "", starterFlowchart: undefined as Prisma.InputJsonValue | undefined,
  };
  let tasks: Omit<Prisma.MissionTaskCreateManyMissionInput, "position">[] = [], tests: Omit<Prisma.TestCaseCreateManyMissionInput, "position">[] = [];
  if (quiz) {
    if (!i.tasks.length) throw new AppError(400, "Add at least one question.");
    tasks = i.tasks.map((t) => {
      if (t.kind === "choice" && !t.options.includes(t.answer)) throw new AppError(400, `The answer of "${t.prompt}" must be one of its options.`);
      if (t.kind === "order" && t.options.length < 2) throw new AppError(400, `"${t.prompt}" needs at least two items.`);
      return t.kind === "order" ? { ...t, answer: t.options.join("|") } : t.kind === "text" ? { ...t, options: [] } : t;
    });
  } else {
    if (!i.solution.trim()) throw new AppError(400, "Add a solution. It is used to calculate the expected output.");
    const s = await compileSource(i.solution, i.language, parsePython, "solution");
    data.solutionPython = s.python; data.solutionJavascript = s.javascript;
    const cases = i.tests.length ? i.tests : [{ inputs: [], hidden: false }];
    tests = cases.map((t, n) => ({ name: `Test ${n + 1}`, inputs: t.inputs, hidden: t.hidden, expected: expectedOutput(s.program, t.inputs) }));
    if (i.mode === "PREDICT") {
      data.starterPython = s.python; data.starterJavascript = s.javascript; data.starterFlowchart = s.flowchart as unknown as Prisma.InputJsonValue;
      tasks = predictQuestions(s.program, cases[0].inputs, i.ask.length ? i.ask : ["output"]); tests = tests.slice(0, 1);
    } else {
      checkRequired(s.program, i.requiredBlocks);
      if (i.mode === "DEBUG" && !i.starter.trim()) throw new AppError(400, "Add the program that students must repair.");
      if (i.starter.trim() && i.mode !== "BUILD") {
        const b = await compileSource(i.starter, i.language, parsePython, "starting program");
        data.starterPython = b.python; data.starterJavascript = b.javascript; data.starterFlowchart = b.flowchart as unknown as Prisma.InputJsonValue;
      }
    }
  }
  return db.$transaction(async (tx) => {
    const last = await tx.mission.aggregate({ where: { levelId: i.levelId }, _max: { position: true } });
    const m = id ? await tx.mission.update({ where: { id }, data }) : await tx.mission.create({ data: { ...data, authorId, position: (last._max.position ?? 0) + 1 } });
    await tx.missionTask.deleteMany({ where: { missionId: m.id } });
    await tx.testCase.deleteMany({ where: { missionId: m.id } });
    await tx.missionTask.createMany({ data: tasks.map((t, n) => ({ ...t, missionId: m.id, position: n + 1 })) });
    await tx.testCase.createMany({ data: tests.map((t, n) => ({ ...t, missionId: m.id, position: n + 1 })) });
    return { id: m.id };
  });
}

export const lessonInput = z.object({
  levelId: z.string().min(1), title: text(120).min(2), summary: text(300), minutes: z.number().int().min(1).max(120), published: z.boolean(),
  sections: z.array(z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("text"), title: text(150).min(1), text: text(6000).min(1) }),
    z.object({ kind: z.literal("example"), title: text(150).min(1), python: z.string().min(1).max(10_000), inputs: z.array(z.string().max(200)).max(30), note: text(1000) }),
    z.object({ kind: z.literal("quiz"), question: text(500).min(3), options: z.array(text(200).min(1)).min(2).max(6), answer: text(200).min(1), explain: text(500) }),
    z.object({ kind: z.literal("order"), prompt: text(500).min(3), items: z.array(text(200).min(1).refine((s) => !s.includes("|"), "The character | is not allowed")).min(2).max(10) }),
  ])).min(1, "Add at least one section").max(30),
});
export async function saveLesson(authorId: string, id: string | null, i: z.output<typeof lessonInput>) {
  const content = await Promise.all(i.sections.map(async ({ kind, ...body }, n) => {
    const out: Record<string, unknown> = { ...body };
    if (kind === "example") {
      const b = body as { python: string; inputs: string[] }, c = await compileSource(b.python, "python", parsePython, `example in section ${n + 1}`);
      expectedOutput(c.program, b.inputs);
      Object.assign(out, { javascript: c.javascript, flowchart: c.flowchart });
    }
    if (kind === "quiz") { const b = body as { options: string[]; answer: string; question: string }; if (!b.options.includes(b.answer)) throw new AppError(400, `The answer of "${b.question}" must be one of its options.`); }
    return { position: n + 1, kind, body: out as Prisma.InputJsonValue };
  }));
  const data = { levelId: i.levelId, title: i.title, summary: i.summary, minutes: i.minutes, published: i.published };
  return db.$transaction(async (tx) => {
    const last = await tx.lesson.aggregate({ where: { levelId: i.levelId }, _max: { position: true } });
    const l = id ? await tx.lesson.update({ where: { id }, data }) : await tx.lesson.create({ data: { ...data, authorId, position: (last._max.position ?? 0) + 1 } });
    await tx.lessonContent.deleteMany({ where: { lessonId: l.id } });
    await tx.lessonContent.createMany({ data: content.map((c) => ({ ...c, lessonId: l.id })) });
    return { id: l.id };
  });
}
