import "server-only";
import type { Language, Mission, MissionTask, Prisma, TestCase } from "@prisma/client";
import { z } from "zod";
import { flowchartToProgram } from "@/engine/flowchart/to-ir";
import { type Flowchart, flowchartSchema } from "@/engine/flowchart/types";
import { BLOCK_NAMES, gradeProgram, sameOutput, type TestResult } from "@/engine/learning/grading";
import { analyzeProgram } from "@/engine/learning/analyze";
import type { Issue, Program } from "@/engine/ir/types";
import { javascriptToProgram } from "@/engine/parsers/javascript";
import { missionRewards } from "@/features/gamification/rules";
import { afterActivity, award, lockProfile } from "@/features/gamification/service";
import { assignedTo, labelsFor, requireMissionAccess, shuffled } from "@/features/learning/service";
import { db } from "@/lib/database/client";
import { getContentTr } from "@/lib/i18n/server";
import { AppError, notFound } from "@/lib/server/errors";
import { parsePython } from "@/lib/server/python-ast";

export const workSchema = z.object({
  language: z.enum(["FLOWCHART", "PYTHON", "JAVASCRIPT"]),
  flowchart: flowchartSchema.nullish(),
  source: z.string().max(20_000).default(""),
  answers: z.record(z.string(), z.string().max(5000)).default({}),
});
export type Work = z.output<typeof workSchema>;
const asJson = (f: unknown) => (f ?? undefined) as Prisma.InputJsonValue | undefined;

export async function programFrom(work: Pick<Work, "language" | "flowchart" | "source">): Promise<{ program: Program | null; issues: Issue[] }> {
  if (work.language === "FLOWCHART") {
    if (!work.flowchart) throw new AppError(400, "The flowchart is missing.");
    return flowchartToProgram(work.flowchart);
  }
  return work.language === "PYTHON" ? parsePython(work.source) : javascriptToProgram(work.source);
}

export interface TaskResult { id: string; prompt: string; given: string; correct: boolean; answer?: string; explanation?: string }
export interface Outcome { passed: boolean; score: number; tests: TestResult[]; tasks: TaskResult[]; notes: string[] }
const quizMode = (m: { mode: string }) => m.mode === "PREDICT" || m.mode === "ASSESSMENT";

/** Grades work without side effects. Student code is parsed and interpreted, never executed. */
export async function gradeWork(m: Mission & { tasks: MissionTask[]; testCases: TestCase[] }, work: Work): Promise<Outcome> {
  if (quizMode(m)) {
    const tasks = m.tasks.map((t): TaskResult => {
      const given = work.answers[t.id] ?? "", correct = t.kind === "text" ? sameOutput(given.toLowerCase(), t.answer.toLowerCase()) : given === t.answer;
      return { id: t.id, prompt: t.prompt, given, correct, ...(m.mode === "PREDICT" ? { answer: t.answer, explanation: t.explanation } : correct ? { explanation: t.explanation } : {}) };
    });
    const score = tasks.length ? Math.round((tasks.filter((t) => t.correct).length / tasks.length) * 100) : 0;
    return { passed: m.mode === "PREDICT" ? score === 100 : score >= 70, score, tests: [], tasks, notes: [] };
  }
  if (m.mode === "BUILD" && work.language !== "FLOWCHART") throw new AppError(400, "Solve this mission with a flowchart.");
  if (m.mode === "CODE" && work.language === "FLOWCHART") throw new AppError(400, "Solve this mission with Python or JavaScript.");
  const { program, issues } = await programFrom(work);
  if (!program) return { passed: false, score: 0, tests: [], tasks: [], notes: issues.filter((i) => i.severity === "error").map((i) => `${i.line ? `Line ${i.line}: ` : ""}${i.message}`) };
  const g = gradeProgram(program, m.testCases.map((t) => ({ id: t.id, name: t.name, inputs: t.inputs, expected: t.expected, hidden: t.hidden })), m.requiredBlocks);
  const notes = g.missingBlocks.map((b) => `This mission needs a ${BLOCK_NAMES[b] ?? b} block.`);
  if (!g.passed) notes.push(...analyzeProgram(program).slice(0, 2).map((i) => i.question));
  return { passed: g.passed, score: g.score, tests: g.tests, tasks: [], notes };
}
export const loadMission = async (id: string) => {
  const m = await db.mission.findUnique({ where: { id }, include: { tasks: { orderBy: { position: "asc" } }, testCases: { orderBy: { position: "asc" } } } });
  if (!m) throw notFound("This mission");
  return m;
};
export const hideSecret = (t: TestResult): TestResult => (t.hidden ? { ...t, inputs: [], expected: "", actual: "", error: t.error ? "The program stopped with an error." : undefined } : t);

/** The stored result stays in the original language. Only what the student reads is translated. */
export async function inLanguage(g: Outcome): Promise<Outcome> {
  const t = await getContentTr();
  return { ...g, tests: g.tests.map((x) => ({ ...hideSecret(x), name: t(x.name) })), tasks: g.tasks.map((x) => ({ ...x, prompt: t(x.prompt), ...(x.explanation ? { explanation: t(x.explanation) } : {}) })) };
}
export async function submitWork(userId: string, missionId: string, work: Work) {
  const m = await loadMission(missionId);
  await requireMissionAccess(userId, m);
  const g = await gradeWork(m, work);
  const result = await db.$transaction(async (tx) => {
    await lockProfile(tx, userId);
    const before = await tx.studentSubmission.findUnique({ where: { userId_missionId: { userId, missionId } } });
    const attempts = (before?.attempts ?? 0) + 1, now = new Date();
    // Predict answers are revealed after the first attempt, so a later pass counts as assisted.
    const hintsUsed = (before?.hintsUsed ?? 0) + (m.mode === "PREDICT" && attempts > 1 && !before?.passedAt ? 1 : 0);
    const content = { language: work.language as Language, flowchart: asJson(work.flowchart), source: work.source, answers: asJson(work.answers) };
    const data = { ...content, status: g.passed ? ("PASSED" as const) : ("FAILED" as const), score: g.score, bestScore: Math.max(g.score, before?.bestScore ?? 0), attempts, hintsUsed, submittedAt: now, passedAt: before?.passedAt ?? (g.passed ? now : null) };
    const s = await tx.studentSubmission.upsert({ where: { userId_missionId: { userId, missionId } }, create: { userId, missionId, ...data }, update: data });
    await tx.submissionVersion.create({ data: {
      submissionId: s.id, version: attempts, ...content, passed: g.passed, score: g.score, hintsUsed, notes: g.notes,
      results: { create: g.tests.map((t) => ({ testCaseId: t.testCaseId, name: t.name, inputs: t.inputs, expected: t.expected, actual: t.actual.slice(0, 5000), passed: t.passed, error: t.error })) },
    } });
    for (const a of await tx.assignment.findMany({ where: { missionId, ...assignedTo(userId) } })) {
      const status = g.passed ? ("PASSED" as const) : ("SUBMITTED" as const), key = { assignmentId: a.id, userId };
      await tx.assignmentSubmission.upsert({ where: { assignmentId_userId: key }, create: { ...key, submissionId: s.id, status, late: !!a.dueAt && now > a.dueAt }, update: { status, resubmissions: { increment: 1 }, submittedAt: now } });
    }
    const awards = await award(tx, userId, `mission:${missionId}`, missionRewards(m, { ...g, hintsUsed }).map((reason) => ({ reason })));
    const more = await afterActivity(tx, userId);
    return { submissionId: s.id, attempts, awards: [...awards, ...more.awards], achievements: more.achievements };
  }, { timeout: 15_000 });
  return { ...(await inLanguage(g)), ...result, explanation: g.passed ? (await getContentTr())(m.explanation) : "", solution: g.passed ? { python: m.solutionPython, javascript: m.solutionJavascript } : null };
}
export async function saveDraft(userId: string, missionId: string, work: Work) {
  const m = await loadMission(missionId);
  await requireMissionAccess(userId, m);
  const data = { language: work.language, flowchart: asJson(work.flowchart), source: work.source, answers: asJson(work.answers) };
  await db.studentSubmission.upsert({ where: { userId_missionId: { userId, missionId } }, create: { userId, missionId, ...data }, update: data });
}
/** Reveals hints one at a time and remembers how many were used. */
export async function revealHint(userId: string, missionId: string) {
  const m = await loadMission(missionId), t = await getContentTr();
  await requireMissionAccess(userId, m);
  return db.$transaction(async (tx) => {
    await lockProfile(tx, userId);
    const s = await tx.studentSubmission.upsert({ where: { userId_missionId: { userId, missionId } }, create: { userId, missionId }, update: {} });
    const n = Math.min(m.hints.length, s.hintsUsed + 1);
    if (n > s.hintsUsed) await tx.studentSubmission.update({ where: { id: s.id }, data: { hintsUsed: n } });
    return { hints: m.hints.slice(0, n).map((h) => t(h)), total: m.hints.length };
  });
}
export async function getMissionFor(userId: string, id: string) {
  const m = await loadMission(id), t = await getContentTr();
  await requireMissionAccess(userId, m);
  const s = await db.studentSubmission.findUnique({ where: { userId_missionId: { userId, missionId: id } }, include: { feedback: { orderBy: { createdAt: "desc" }, include: { teacher: { select: { name: true } } } } } });
  return {
    id: m.id, levelId: m.levelId, title: t(m.title), problem: t(m.problem), mode: m.mode, kind: m.kind, difficulty: m.difficulty, concept: m.concept, requiredBlocks: m.requiredBlocks,
    starter: { flowchart: m.starterFlowchart as unknown as Flowchart | null, python: m.starterPython, javascript: m.starterJavascript },
    predictInputs: m.mode === "PREDICT" ? (m.testCases[0]?.inputs ?? []) : [],
    tests: m.mode === "PREDICT" ? [] : m.testCases.filter((c) => !c.hidden).map((c) => ({ name: t(c.name), inputs: c.inputs, expected: c.expected })),
    hiddenTests: m.testCases.filter((t) => t.hidden).length,
    tasks: m.tasks.map((k) => ({ id: k.id, kind: k.kind, prompt: t(k.prompt), options: k.kind === "order" ? shuffled(k.options) : k.options, ...labelsFor(t, k.options) as { labels?: Record<string, string> } })),
    hintsTotal: m.hints.length, hints: m.hints.slice(0, s?.hintsUsed ?? 0).map((h) => t(h)),
    explanation: s?.passedAt ? t(m.explanation) : "", solution: s?.passedAt && m.solutionPython && !quizMode(m) ? { python: m.solutionPython, javascript: m.solutionJavascript } : null,
    work: s ? { language: s.language, flowchart: s.flowchart as unknown as Flowchart | null, source: s.source, answers: (s.answers ?? {}) as Record<string, string>, attempts: s.attempts, passed: !!s.passedAt, status: s.status, bestScore: s.bestScore } : null,
    feedback: (s?.feedback ?? []).map((f) => ({ id: f.id, message: f.message, needsRevision: f.needsRevision, teacher: f.teacher.name, at: f.createdAt.toISOString() })),
  };
}
export type MissionView = Awaited<ReturnType<typeof getMissionFor>>;
export type SubmitResult = Awaited<ReturnType<typeof submitWork>>;
