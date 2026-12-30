import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/database/client";
import type { Tr } from "@/lib/i18n/core";
import { getContentTr } from "@/lib/i18n/server";
import { AppError, notFound } from "@/lib/server/errors";
import { getSettings } from "@/lib/server/settings";
import { levelStates, missionStars } from "@/features/gamification/rules";
import { afterActivity, award, lockProfile } from "@/features/gamification/service";

export const courseAccess = (userId: string): Prisma.CourseWhereInput => ({ published: true, OR: [{ isDefault: true }, { classes: { some: { students: { some: { studentId: userId } } } } }] });
export const assignedTo = (userId: string): Prisma.AssignmentWhereInput => ({
  published: true, OR: [{ studentId: userId }, { studentId: null }], class: { students: { some: { studentId: userId } } },
});

/** All courses of a student with live progress. Nothing here is stored twice. */
export async function getLearningPath(userId: string) {
  const [t, courses, { unlockThreshold }, assignments] = await Promise.all([
    getContentTr(),
    db.course.findMany({
      where: courseAccess(userId), orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
      include: { levels: { where: { published: true }, orderBy: { position: "asc" }, include: {
        lessons: { where: { published: true }, orderBy: { position: "asc" }, select: { id: true, title: true, summary: true, minutes: true, progress: { where: { userId } } } },
        missions: { where: { published: true }, orderBy: { position: "asc" }, select: { id: true, title: true, mode: true, kind: true, difficulty: true, concept: true, submissions: { where: { userId }, select: { status: true, passedAt: true, bestScore: true, versions: { where: { passed: true, hintsUsed: 0 }, select: { id: true }, take: 1 } } } } },
      } } },
    }),
    getSettings(),
    db.assignment.findMany({ where: assignedTo(userId), select: { missionId: true } }),
  ]);
  const assigned = new Set(assignments.map((a) => a.missionId));
  return courses.map((c) => {
    const levels = c.levels.map((l) => ({
      id: l.id, position: l.position, title: t(l.title), introduction: t(l.introduction), objectives: l.objectives.map((o) => t(o)), topics: l.topics.map((o) => t(o)), summary: t(l.summary),
      lessons: l.lessons.map(({ progress, ...x }) => ({ ...x, title: t(x.title), summary: t(x.summary), done: !!progress[0]?.completedAt, percent: progress[0]?.percent ?? 0 })),
      missions: l.missions.map(({ submissions: [s], ...x }) => ({ ...x, title: t(x.title), done: !!s?.passedAt, status: s?.status ?? null, bestScore: s?.bestScore ?? 0, stars: missionStars({ passed: !!s?.passedAt, bestScore: s?.bestScore ?? 0, withoutHints: !!s?.versions.length }) })),
    }));
    const states = levelStates(levels.map((l) => ({ total: l.lessons.length + l.missions.length, done: [...l.lessons, ...l.missions].filter((x) => x.done).length })), unlockThreshold);
    return { id: c.id, title: t(c.title), description: t(c.description), levels: levels.map((l, i) => ({ ...l, ...states[i], missions: l.missions.map((m) => ({ ...m, assigned: assigned.has(m.id), open: states[i].unlocked || assigned.has(m.id) })) })) };
  });
}
export type LearningPath = Awaited<ReturnType<typeof getLearningPath>>;
export type PathLevel = LearningPath[number]["levels"][number];

export async function getLevelFor(userId: string, levelId: string): Promise<PathLevel> {
  const l = (await getLearningPath(userId)).flatMap((c) => c.levels).find((x) => x.id === levelId);
  if (!l) throw notFound("This level");
  return l;
}
async function requireOpenLevel(userId: string, levelId: string) {
  const l = await getLevelFor(userId, levelId);
  if (!l.unlocked) throw new AppError(403, "This level is still locked. Make more progress in the previous level first.");
  return l;
}

type Body = { items?: string[]; answer?: string; explain?: string } & Record<string, unknown>;
export function shuffled(items: string[]) {
  const out = [...items].sort((a, b) => a.length - b.length || a.localeCompare(b));
  return out.join("|") === items.join("|") ? out.reverse() : out;
}
const READ = new Set(["title", "text", "note", "question", "prompt"]);
/** Answers are compared with the original text, so options keep it and only get a translated label. */
export function labelsFor(t: Tr, items: string[] = []) {
  const labels = Object.fromEntries(items.map((x) => [x, t(x)] as const).filter(([a, b]) => a !== b));
  return Object.keys(labels).length ? { labels } : {};
}
export async function getLessonFor(userId: string, id: string) {
  const lesson = await db.lesson.findFirst({ where: { id, published: true }, include: { content: { orderBy: { position: "asc" } }, level: true, progress: { where: { userId } } } });
  if (!lesson) throw notFound("This lesson");
  const level = await requireOpenLevel(userId, lesson.levelId), t = await getContentTr();
  return {
    id, title: t(lesson.title), summary: t(lesson.summary), minutes: lesson.minutes, level, done: !!lesson.progress[0]?.completedAt,
    // Answers stay on the server.
    content: lesson.content.map((c) => {
      const { answer: _a, explain: _e, items, ...body } = c.body as Body;
      const words = Object.fromEntries(Object.entries(body).map(([k, v]) => [k, READ.has(k) && typeof v === "string" ? t(v) : v]));
      return { id: c.id, kind: c.kind, body: { ...words, ...(items ? { items: shuffled(items) } : {}), ...labelsFor(t, items ?? (body.options as string[] | undefined)) } };
    }),
  };
}
function check(kind: string, body: Body, answer: string) {
  return kind === "order" ? answer === (body.items ?? []).join("|") : answer === body.answer;
}
export async function checkLessonAnswer(userId: string, lessonId: string, contentId: string, answer: string) {
  const c = await db.lessonContent.findFirst({ where: { id: contentId, lessonId, lesson: { published: true } }, include: { lesson: true } });
  if (!c) throw notFound("This question");
  await requireOpenLevel(userId, c.lesson.levelId);
  const body = c.body as Body, correct = check(c.kind, body, answer), t = await getContentTr();
  return { correct, explain: t(correct ? (body.explain ?? "The order is correct.") : c.kind === "order" ? "Not quite. Which step depends on another one being finished?" : "Not quite. Read the section above again and compare the options.") };
}
/** Loads a published lesson and makes sure that every question is answered correctly. */
export async function checkedLesson(lessonId: string, answers: Record<string, string>) {
  const lesson = await db.lesson.findFirst({ where: { id: lessonId, published: true }, include: { content: true } });
  if (!lesson) throw notFound("This lesson");
  const open = lesson.content.filter((c) => (c.kind === "quiz" || c.kind === "order") && !check(c.kind, c.body as Body, answers[c.id] ?? ""));
  if (open.length) throw new AppError(400, `Answer the remaining ${open.length === 1 ? "question" : `${open.length} questions`} correctly to finish this lesson.`);
  return lesson;
}
export async function completeLesson(userId: string, lessonId: string, answers: Record<string, string>) {
  const lesson = await checkedLesson(lessonId, answers);
  await requireOpenLevel(userId, lesson.levelId);
  return db.$transaction(async (tx) => {
    await lockProfile(tx, userId);
    const before = await tx.studentProgress.findUnique({ where: { userId_lessonId: { userId, lessonId } } });
    if (!before?.completedAt) await tx.studentProgress.upsert({ where: { userId_lessonId: { userId, lessonId } }, create: { userId, lessonId, percent: 100, completedAt: new Date() }, update: { percent: 100, completedAt: new Date() } });
    const awards = await award(tx, userId, `lesson:${lessonId}`, [{ reason: "LESSON" }]);
    const more = await afterActivity(tx, userId);
    return { awards: [...awards, ...more.awards], achievements: more.achievements };
  });
}
/** Missions are open when their level is unlocked, or when a teacher assigned them. */
export async function requireMissionAccess(userId: string, m: { id: string; levelId: string; published: boolean }) {
  if (await db.assignment.count({ where: { missionId: m.id, ...assignedTo(userId) } })) return;
  if (!m.published) throw notFound("This mission");
  await requireOpenLevel(userId, m.levelId);
}
