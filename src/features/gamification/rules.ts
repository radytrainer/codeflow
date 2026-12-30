/** Pure XP, level, streak and achievement rules. */
export const XP = { LESSON: 20, MISSION: 50, ALL_TESTS: 30, NO_HINTS: 20, CHALLENGE: 100, PERFECT_ASSESSMENT: 150 } as const;
export type XpReason = keyof typeof XP | "DAILY";
export const XP_LABELS: Record<XpReason, string> = {
  LESSON: "Lesson completed", MISSION: "Mission completed", ALL_TESTS: "All tests passed", NO_HINTS: "Solved without hints",
  CHALLENGE: "Challenge completed", PERFECT_ASSESSMENT: "Perfect assessment", DAILY: "Daily mission",
};
/** Player level from total XP. Each level needs a little more than the previous one. */
export function playerLevel(xp: number) {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 100)) + 1;
  const from = (level - 1) ** 2 * 100, to = level ** 2 * 100;
  return { level, into: xp - from, needed: to - from, percent: Math.round(((xp - from) / (to - from)) * 100) };
}
export function missionRewards(m: { mode: string; kind: string }, r: { passed: boolean; score: number; hintsUsed: number }): (keyof typeof XP)[] {
  if (!r.passed) return [];
  if (m.kind === "ASSESSMENT") return ["MISSION", ...(r.score === 100 ? (["PERFECT_ASSESSMENT"] as const) : [])];
  return [
    m.kind === "CHALLENGE" ? "CHALLENGE" : "MISSION",
    ...(m.mode !== "PREDICT" ? (["ALL_TESTS"] as const) : []),
    ...(r.hintsUsed === 0 ? (["NO_HINTS"] as const) : []),
  ];
}

/** One star each for passing, a full score and a pass without hints. */
export const missionStars = (r: { passed: boolean; bestScore: number; withoutHints: boolean }) => (r.passed ? 1 + Number(r.bestScore === 100) + Number(r.withoutHints) : 0);

/** Calendar day in UTC, stored as a DATE. */
export const dayOf = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
export function nextStreak(last: Date | null, streak: number, today = dayOf()) {
  if (!last) return 1;
  const days = Math.round((today.getTime() - dayOf(last).getTime()) / 86_400_000);
  return days <= 0 ? Math.max(1, streak) : days === 1 ? streak + 1 : 1;
}
/** A streak that was not continued yesterday or today is shown as zero. */
export const visibleStreak = (last: Date | null, streak: number, today = dayOf()) =>
  last && today.getTime() - dayOf(last).getTime() <= 86_400_000 ? streak : 0;

export interface Stats { lessons: number; passed: number; buildPassed: number; conditionPassed: number; loopPassed: number; debugPassed: number; pythonPassed: number; javascriptPassed: number; challengePassed: number }
export const ACHIEVEMENTS: { id: string; title: string; description: string; icon: string; goal: number; stat: keyof Stats }[] = [
  { id: "logic-beginner", title: "Logic Beginner", description: "Complete 3 lessons", icon: "Sprout", goal: 3, stat: "lessons" },
  { id: "flowchart-master", title: "Flowchart Master", description: "Pass 10 flowchart missions", icon: "Workflow", goal: 10, stat: "buildPassed" },
  { id: "condition-expert", title: "Condition Expert", description: "Pass 5 missions about conditions", icon: "GitBranch", goal: 5, stat: "conditionPassed" },
  { id: "loop-master", title: "Loop Master", description: "Pass 5 missions about loops", icon: "Repeat", goal: 5, stat: "loopPassed" },
  { id: "debugging-detective", title: "Debugging Detective", description: "Repair 5 broken programs", icon: "Bug", goal: 5, stat: "debugPassed" },
  { id: "python-explorer", title: "Python Explorer", description: "Pass 5 missions with Python code", icon: "FileCode", goal: 5, stat: "pythonPassed" },
  { id: "javascript-explorer", title: "JavaScript Explorer", description: "Pass 5 missions with JavaScript code", icon: "Braces", goal: 5, stat: "javascriptPassed" },
  { id: "problem-solver", title: "Problem Solver", description: "Complete 10 challenges", icon: "Trophy", goal: 10, stat: "challengePassed" },
];

export type DailyKey = "lesson" | "mission" | "no-hints" | "debug" | "predict" | "code" | "flowchart";
export const DAILY: { key: DailyKey; title: string; xp: number; href: string }[] = [
  { key: "lesson", title: "Complete a lesson", xp: 10, href: "/student/learn" },
  { key: "mission", title: "Pass a mission", xp: 15, href: "/student/missions" },
  { key: "no-hints", title: "Pass a mission without hints", xp: 20, href: "/student/missions" },
  { key: "debug", title: "Repair a broken program", xp: 20, href: "/student/missions?mode=DEBUG" },
  { key: "predict", title: "Predict an output correctly", xp: 15, href: "/student/missions?mode=PREDICT" },
  { key: "code", title: "Pass a mission with Python or JavaScript", xp: 20, href: "/student/missions?mode=CODE" },
  { key: "flowchart", title: "Pass a flowchart mission", xp: 15, href: "/student/missions?mode=BUILD" },
];
/** Three goals per student and day: stable during the day, different tomorrow. */
export function dailyGoals(userId: string, day = dayOf()) {
  let h = 2166136261;
  for (const c of `${userId}:${day.toISOString()}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const pool = [...DAILY], out: typeof DAILY = [];
  while (out.length < 3) { out.push(...pool.splice(h % pool.length, 1)); h = Math.imul(h ^ (h >>> 13), 1540483477) >>> 0; }
  return out;
}

export interface LevelProgress { total: number; done: number; percent: number; unlocked: boolean; state: "completed" | "current" | "locked" | "available" }
/** A level opens when the previous one reaches the threshold. */
export function levelStates(levels: { total: number; done: number }[], threshold: number): LevelProgress[] {
  let open = true, current = false;
  return levels.map((l) => {
    const percent = l.total ? Math.round((l.done / l.total) * 100) : 0, unlocked = open;
    if (l.total > 0 && percent < threshold) open = false;
    const state = !unlocked ? "locked" : percent === 100 ? "completed" : current ? "available" : "current";
    if (state === "current") current = true;
    return { ...l, percent, unlocked, state };
  });
}
