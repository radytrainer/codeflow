import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/database/client";
import { forbidden } from "@/lib/server/errors";
import type { SessionUser } from "@/lib/server/session";
import { dayOf, visibleStreak } from "@/features/gamification/rules";

const DAY = 86_400_000;
export const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
/** Teachers see their own classes. Administrators see all. */
export const classScope = (u: SessionUser): Prisma.ClassWhereInput => (u.role === "ADMIN" ? {} : { teacherId: u.id });
export const studentScope = (u: SessionUser): Prisma.UserWhereInput => ({ role: "STUDENT", ...(u.role === "ADMIN" ? {} : { enrollments: { some: { class: { teacherId: u.id } } } }) });
export async function requireClass(u: SessionUser, id: string) {
  const c = await db.class.findFirst({ where: { id, ...classScope(u) } });
  if (!c) throw forbidden("This class is not one of yours.");
  return c;
}
export async function requireStudent(u: SessionUser, id: string) {
  const s = await db.user.findFirst({ where: { id, ...studentScope(u) }, include: { studentProfile: true, enrollments: { include: { class: true }, where: { class: classScope(u) } } } });
  if (!s) throw forbidden("This student is not in one of your classes.");
  return s;
}
const rate = (a: number, b: number) => (b ? Math.round((a / b) * 100) : null);

export interface StudentRow { id: string; name: string; email: string; classes: string[]; xp: number; streak: number; lessons: number; missions: number; progress: number; attempts: number; passRate: number | null; hints: number; minutes: number; lastActive: string | null; support: string[] }
export async function studentRows(where: Prisma.UserWhereInput, scope: Prisma.ClassWhereInput = {}): Promise<StudentRow[]> {
  const [users, lessonTotal, missionTotal] = await Promise.all([
    db.user.findMany({
      where, orderBy: { name: "asc" },
      include: {
        studentProfile: true, enrollments: { where: { class: scope }, include: { class: { select: { name: true } } } }, sessions: { select: { seconds: true, lastSeen: true } },
        progress: { where: { completedAt: { not: null }, lesson: { published: true } }, select: { lessonId: true } },
        submissions: { select: { passedAt: true, attempts: true, hintsUsed: true, submittedAt: true, mission: { select: { published: true } }, versions: { select: { passed: true } } } },
      },
    }),
    db.lesson.count({ where: { published: true, level: { published: true, course: { isDefault: true } } } }), db.mission.count({ where: { published: true, level: { published: true, course: { isDefault: true } } } }),
  ]);
  return users.map((u) => {
    const versions = u.submissions.flatMap((s) => s.versions), missions = u.submissions.filter((s) => s.passedAt && s.mission.published).length, lessons = u.progress.length;
    const passRate = rate(versions.filter((v) => v.passed).length, versions.length);
    const last = Math.max(0, ...u.sessions.map((s) => s.lastSeen.getTime()), ...u.submissions.map((s) => s.submittedAt?.getTime() ?? 0));
    const support: string[] = [];
    if (!last && Date.now() - u.createdAt.getTime() > 3 * DAY) support.push("Has not started");
    else if (last && Date.now() - last > 7 * DAY) support.push("Not active for a week");
    if (versions.length >= 4 && passRate! < 35) support.push("Low success rate");
    if (u.submissions.some((s) => !s.passedAt && s.attempts >= 4)) support.push("Stuck on a mission");
    return {
      id: u.id, name: u.name, email: u.email, classes: u.enrollments.map((e) => e.class.name), xp: u.studentProfile?.xp ?? 0,
      streak: visibleStreak(u.studentProfile?.lastActiveDate ?? null, u.studentProfile?.streak ?? 0), lessons, missions,
      progress: Math.min(100, rate(lessons + missions, lessonTotal + missionTotal) ?? 0), attempts: versions.length, passRate, hints: u.submissions.reduce((s, x) => s + x.hintsUsed, 0),
      minutes: Math.round(u.sessions.reduce((s, x) => s + x.seconds, 0) / 60), lastActive: last ? new Date(last).toISOString() : null, support,
    };
  });
}
/** Success by activity type, concept and level for any set of students. */
export async function performance(where: Prisma.UserWhereInput) {
  const [versions, levels, results] = await Promise.all([
    db.submissionVersion.findMany({ where: { submission: { user: where } }, select: { passed: true, language: true, submission: { select: { userId: true, mission: { select: { mode: true, concept: true } } } } } }),
    db.learningLevel.findMany({
      where: { published: true, course: { isDefault: true } }, orderBy: { position: "asc" },
      include: { lessons: { where: { published: true }, select: { _count: { select: { progress: { where: { completedAt: { not: null }, user: where } } } } } }, missions: { where: { published: true }, select: { _count: { select: { submissions: { where: { passedAt: { not: null }, user: where } } } } } } },
    }),
    db.user.count({ where }),
  ]);
  const group = (key: (v: (typeof versions)[number]) => string) => {
    const m = new Map<string, { passed: number; total: number }>();
    for (const v of versions) { const e = m.get(key(v)) ?? { passed: 0, total: 0 }; e.total++; if (v.passed) e.passed++; m.set(key(v), e); }
    return [...m].map(([name, e]) => ({ name, ...e, rate: rate(e.passed, e.total)! }));
  };
  const pick = (modes: string[]) => { const v = versions.filter((x) => modes.includes(x.submission.mission.mode)); return { rate: rate(v.filter((x) => x.passed).length, v.length), total: v.length }; };
  return {
    flowchart: pick(["BUILD"]), coding: pick(["CODE"]), debugging: pick(["DEBUG"]), predicting: pick(["PREDICT"]),
    concepts: group((v) => v.submission.mission.concept).map((c) => ({ ...c, failed: c.total - c.passed })).sort((a, b) => b.failed - a.failed),
    languages: group((v) => v.language).map(({ name, total }) => ({ name, total })),
    levels: levels.map((l) => {
      const done = [...l.lessons.map((x) => x._count.progress), ...l.missions.map((x) => x._count.submissions)].reduce((a, b) => a + b, 0);
      return { id: l.id, position: l.position, title: l.title, percent: rate(done, (l.lessons.length + l.missions.length) * results) ?? 0 };
    }),
  };
}
/** Minutes per day for the last seven days, oldest first. */
export async function weeklyMinutes(where: Prisma.UserWhereInput) {
  const today = dayOf(), from = new Date(today.getTime() - 6 * DAY);
  const rows = await db.learningSession.groupBy({ by: ["day"], where: { user: where, day: { gte: from } }, _sum: { seconds: true } });
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(from.getTime() + i * DAY);
    return { label: d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" }), value: Math.round((rows.find((r) => r.day.getTime() === d.getTime())?._sum.seconds ?? 0) / 60) };
  });
}
/** Counts only time between two signals that are close together, so an idle tab adds nothing. */
export async function heartbeat(userId: string) {
  const now = new Date(), day = dayOf(now), key = { userId, day };
  const s = await db.learningSession.findUnique({ where: { userId_day: key } });
  if (!s) return void (await db.learningSession.createMany({ data: [{ ...key, lastSeen: now }], skipDuplicates: true }));
  const gap = (now.getTime() - s.lastSeen.getTime()) / 1000;
  await db.learningSession.updateMany({ where: { ...key, lastSeen: s.lastSeen }, data: { lastSeen: now, ...(gap <= 90 ? { seconds: { increment: Math.round(gap) } } : {}) } });
}
/** Quotes every field and neutralises spreadsheet formulas. */
export const csv = (rows: (string | number | null)[][]) =>
  "\uFEFF" + rows.map((r) => r.map((v) => { let s = String(v ?? ""); if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; return `"${s.replace(/"/g, '""')}"`; }).join(",")).join("\r\n");
