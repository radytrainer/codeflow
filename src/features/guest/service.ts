import "server-only";
import { z } from "zod";
import { checkLessonAnswer, checkedLesson, completeLesson, getLearningPath, getLessonFor, type PathLevel } from "@/features/learning/service";
import { getMissionFor, gradeWork, inLanguage, loadMission, saveDraft, submitWork, type SubmitResult, workSchema } from "@/features/submissions/service";
import { db } from "@/lib/database/client";
import { getContentTr } from "@/lib/i18n/server";
import { AppError } from "@/lib/server/errors";

/** Visitors have no row in any table, so queries for this id find no progress. Nothing is ever saved for it. */
const VISITOR = "";
export const LOGIN_NEEDED = "Log in or create an account to play this level.";

/** The default course as a visitor sees it. Only the first level can be played without an account. */
export async function getGuestLevels(): Promise<PathLevel[]> {
  const course = await db.course.findFirst({ where: { isDefault: true, published: true }, select: { id: true } });
  const levels = (await getLearningPath(VISITOR)).find((c) => c.id === course?.id)?.levels ?? [];
  return levels.map((l, i) => ({ ...l, unlocked: i === 0, state: i === 0 ? "current" : "locked", missions: l.missions.map((m) => ({ ...m, open: i === 0 })) }));
}
async function requireFree(kind: "missions" | "lessons", id: string) {
  const levels = await getGuestLevels(), level = levels.find((l) => l[kind].some((x) => x.id === id));
  if (!level) throw new AppError(404, "This page does not exist or is not published.");
  if (level !== levels[0]) throw new AppError(401, LOGIN_NEEDED);
  return level;
}
export async function getGuestMission(id: string) { const level = await requireFree("missions", id); return { level, mission: await getMissionFor(VISITOR, id) }; }
export async function getGuestLesson(id: string) { const level = await requireFree("lessons", id); return { level, lesson: await getLessonFor(VISITOR, id) }; }

export async function gradeGuestMission(id: string, work: z.output<typeof workSchema>): Promise<SubmitResult> {
  await requireFree("missions", id);
  const m = await loadMission(id), g = await gradeWork(m, work), t = await getContentTr();
  return { ...(await inLanguage(g)), submissionId: "", attempts: 1, awards: [], achievements: [], explanation: g.passed ? t(m.explanation) : "", solution: g.passed ? { python: m.solutionPython, javascript: m.solutionJavascript } : null };
}
export async function guestHints(id: string, count: number) {
  await requireFree("missions", id);
  const { hints } = await loadMission(id), t = await getContentTr();
  return { hints: hints.slice(0, count).map((h) => t(h)), total: hints.length };
}
export async function checkGuestAnswer(id: string, contentId: string, answer: string) { await requireFree("lessons", id); return checkLessonAnswer(VISITOR, id, contentId, answer); }
export async function completeGuestLesson(id: string, answers: Record<string, string>) { await requireFree("lessons", id); await checkedLesson(id, answers); return { awards: [], achievements: [] }; }

export const importSchema = z.object({
  lessons: z.array(z.object({ id: z.string().max(60), answers: z.record(z.string(), z.string().max(3000)) })).max(30),
  missions: z.array(z.object({ id: z.string().max(60), passed: z.boolean(), hints: z.number().int().min(0).max(20), work: workSchema })).max(30),
});
/** Adds what someone did before logging in. Everything is checked and graded again, so the browser cannot claim results. */
export async function importGuestProgress(userId: string, input: z.output<typeof importSchema>) {
  const free = (await getGuestLevels())[0];
  let xp = 0, lessons = 0, missions = 0;
  const attempt = async <T,>(fn: () => Promise<T>) => { try { return await fn(); } catch (e) { if (e instanceof AppError) return null; throw e; } };
  for (const l of input.lessons.filter((x) => free?.lessons.some((y) => y.id === x.id))) {
    const r = await attempt(() => completeLesson(userId, l.id, l.answers));
    if (r) { lessons++; xp += r.awards.reduce((s, a) => s + a.amount, 0); }
  }
  for (const m of input.missions.filter((x) => free?.missions.some((y) => y.id === x.id))) {
    const key = { userId_missionId: { userId, missionId: m.id } }, before = await db.studentSubmission.findUnique({ where: key });
    if (before?.passedAt) continue;
    if (!m.passed) { if (!before) await attempt(() => saveDraft(userId, m.id, m.work)); continue; }
    if (!before && m.hints) await db.studentSubmission.create({ data: { userId, missionId: m.id, hintsUsed: m.hints } });
    const r = await attempt(() => submitWork(userId, m.id, m.work));
    if (r) { if (r.passed) missions++; xp += r.awards.reduce((s, a) => s + a.amount, 0); }
  }
  return { xp, lessons, missions };
}
