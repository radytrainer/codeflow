import "server-only";
import type { MissionDraft } from "@/components/teacher/mission-editor";
import type { LessonDraft, Section } from "@/components/teacher/lesson-editor";
import { db } from "@/lib/database/client";
export async function levelOptions() {
  const rows = await db.learningLevel.findMany({ orderBy: [{ course: { isDefault: "desc" } }, { courseId: "asc" }, { position: "asc" }], include: { course: { select: { title: true, isDefault: true } } } });
  return rows.map((l) => ({ id: l.id, label: `${l.course.isDefault ? "" : `${l.course.title}: `}${l.position}. ${l.title}` }));
}
/** Predict questions are stored as text. This finds the instruction that produced each one. */
export function askFromPrompt(p: string) {
  if (p.startsWith("What will the program display")) return "output";
  if (p.startsWith("How many loop")) return "iterations";
  if (p.startsWith("Write the answer of each decision")) return "decisions";
  const v = /final value of (\w+)\?/.exec(p);
  return v ? `var:${v[1]}` : null;
}
export async function missionDraft(id: string): Promise<MissionDraft | null> {
  const m = await db.mission.findUnique({ where: { id }, include: { tasks: { orderBy: { position: "asc" } }, testCases: { orderBy: { position: "asc" } } } });
  return m && {
    levelId: m.levelId, title: m.title, problem: m.problem, mode: m.mode, kind: m.kind, difficulty: m.difficulty, concept: m.concept, hints: m.hints, explanation: m.explanation, published: m.published, requiredBlocks: m.requiredBlocks,
    language: "python", solution: m.solutionPython, starter: m.mode === "PREDICT" ? "" : m.starterPython, tests: m.testCases.map((t) => ({ inputs: t.inputs, hidden: t.hidden })),
    ask: m.mode === "PREDICT" ? m.tasks.flatMap((t) => askFromPrompt(t.prompt) ?? []) : [],
    tasks: m.mode === "ASSESSMENT" ? m.tasks.map((t) => ({ kind: t.kind as "choice", prompt: t.prompt, options: t.options, answer: t.answer, explanation: t.explanation })) : [],
  };
}
export const emptyMission = (levelId: string): MissionDraft => ({ levelId, title: "", problem: "", mode: "BUILD", kind: "PRACTICE", difficulty: "EASY", concept: "sequence", hints: [], explanation: "", published: false, requiredBlocks: [], language: "python", solution: "", starter: "", tests: [{ inputs: [], hidden: false }], ask: ["output"], tasks: [] });
export async function lessonDraft(id: string): Promise<LessonDraft | null> {
  const l = await db.lesson.findUnique({ where: { id }, include: { content: { orderBy: { position: "asc" } } } });
  return l && { levelId: l.levelId, title: l.title, summary: l.summary, minutes: l.minutes, published: l.published, sections: l.content.map((c) => { const { flowchart: _f, javascript: _j, ...body } = c.body as Record<string, unknown>; return { kind: c.kind, ...(c.kind === "example" ? { inputs: [], note: "" } : {}), ...body } as unknown as Section; }) };
}
export const emptyLesson = (levelId: string): LessonDraft => ({ levelId, title: "", summary: "", minutes: 8, published: false, sections: [{ kind: "text", title: "", text: "" }] });
