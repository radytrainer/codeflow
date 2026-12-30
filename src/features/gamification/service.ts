import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/database/client";
import { ACHIEVEMENTS, type DailyKey, dailyGoals, dayOf, nextStreak, type Stats, XP, type XpReason } from "./rules";

export type Tx = Prisma.TransactionClient;
/** Serialises reward changes for one student and creates the profile when it is missing. */
export async function lockProfile(tx: Tx, userId: string) {
  await tx.studentProfile.upsert({ where: { userId }, create: { userId }, update: {} });
  await tx.$queryRaw`SELECT user_id FROM student_profiles WHERE user_id = ${userId} FOR UPDATE`;
}
export interface Award { reason: XpReason; amount: number }
/** Awards each reason at most once per reference. Returns only what was new. */
export async function award(tx: Tx, userId: string, reference: string, items: { reason: XpReason; amount?: number }[]): Promise<Award[]> {
  if (!items.length) return [];
  const rows = await tx.xpEvent.createManyAndReturn({
    data: items.map((i) => ({ userId, reference, reason: i.reason, amount: i.amount ?? XP[i.reason as keyof typeof XP] })), skipDuplicates: true,
  });
  const sum = rows.reduce((s, r) => s + r.amount, 0);
  if (sum) await tx.studentProfile.update({ where: { userId }, data: { xp: { increment: sum } } });
  return rows.map((r) => ({ reason: r.reason as XpReason, amount: r.amount }));
}
async function touchStreak(tx: Tx, userId: string) {
  const p = await tx.studentProfile.findUniqueOrThrow({ where: { userId } });
  const streak = nextStreak(p.lastActiveDate, p.streak);
  await tx.studentProfile.update({ where: { userId }, data: { streak, longestStreak: Math.max(streak, p.longestStreak), lastActiveDate: dayOf() } });
}
export async function getStats(tx: Tx, userId: string): Promise<Stats> {
  const [lessons, passed] = await Promise.all([
    tx.studentProgress.count({ where: { userId, completedAt: { not: null } } }),
    tx.studentSubmission.findMany({ where: { userId, passedAt: { not: null } }, select: { mission: { select: { mode: true, kind: true, concept: true } }, versions: { where: { passed: true }, select: { language: true }, distinct: ["language"] } } }),
  ]);
  const n = (f: (s: (typeof passed)[number]) => boolean) => passed.filter(f).length;
  return {
    lessons, passed: passed.length,
    buildPassed: n((s) => s.mission.mode === "BUILD"), debugPassed: n((s) => s.mission.mode === "DEBUG"),
    conditionPassed: n((s) => s.mission.concept === "conditions"), loopPassed: n((s) => s.mission.concept === "loops"),
    pythonPassed: n((s) => s.versions.some((v) => v.language === "PYTHON")), javascriptPassed: n((s) => s.versions.some((v) => v.language === "JAVASCRIPT")),
    challengePassed: n((s) => s.mission.kind === "CHALLENGE"),
  };
}
async function dailyDone(tx: Tx, userId: string): Promise<Record<DailyKey, boolean>> {
  const since = dayOf();
  const [lesson, v] = await Promise.all([
    tx.studentProgress.count({ where: { userId, completedAt: { gte: since } } }),
    tx.submissionVersion.findMany({ where: { passed: true, createdAt: { gte: since }, submission: { userId } }, select: { language: true, hintsUsed: true, submission: { select: { mission: { select: { mode: true } } } } } }),
  ]);
  const mode = (m: string) => v.some((x) => x.submission.mission.mode === m);
  return {
    lesson: lesson > 0, mission: v.length > 0, "no-hints": v.some((x) => x.hintsUsed === 0), debug: mode("DEBUG"), predict: mode("PREDICT"),
    code: v.some((x) => x.language !== "FLOWCHART"), flowchart: mode("BUILD"),
  };
}
export async function getDaily(userId: string) {
  const done = await dailyDone(db, userId);
  return dailyGoals(userId).map((g) => ({ ...g, done: done[g.key] }));
}
/** Runs after any learning activity: streak, daily goals and achievements. */
export async function afterActivity(tx: Tx, userId: string) {
  await touchStreak(tx, userId);
  const done = await dailyDone(tx, userId), day = dayOf().toISOString().slice(0, 10), awards: Award[] = [];
  for (const g of dailyGoals(userId)) if (done[g.key]) awards.push(...(await award(tx, userId, `${day}:${g.key}`, [{ reason: "DAILY", amount: g.xp }])));
  const stats = await getStats(tx, userId);
  const rows = await tx.studentAchievement.createManyAndReturn({ data: ACHIEVEMENTS.filter((a) => stats[a.stat] >= a.goal).map((a) => ({ userId, achievementId: a.id })), skipDuplicates: true });
  return { awards, achievements: ACHIEVEMENTS.filter((a) => rows.some((r) => r.achievementId === a.id)).map((a) => ({ id: a.id, title: a.title })) };
}
export async function getAchievements(userId: string) {
  const [stats, earned] = await Promise.all([getStats(db, userId), db.studentAchievement.findMany({ where: { userId } })]);
  return ACHIEVEMENTS.map((a) => ({ ...a, value: Math.min(a.goal, stats[a.stat]), earnedAt: earned.find((e) => e.achievementId === a.id)?.earnedAt ?? null }));
}
