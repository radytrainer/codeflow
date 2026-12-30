import { completeGuestLesson, getGuestLevels, getGuestMission, gradeGuestMission, guestHints, importGuestProgress } from "@/features/guest/service";
import { beforeAll, describe, expect, it } from "vitest";
import { changePassword, createResetLink, loginLocal, registerLocal, resetPassword } from "@/features/authentication/service";
import { classScope, heartbeat, performance, requireClass, requireStudent, studentRows } from "@/features/analytics/service";
import { completeLesson, checkLessonAnswer, getLearningPath, getLessonFor } from "@/features/learning/service";
import { lessonDraft, missionDraft, emptyMission } from "@/features/missions/editor";
import { saveLesson, saveMission, lessonInput, missionInput } from "@/features/missions/service";
import { getMissionFor, revealHint, saveDraft, submitWork, type Work } from "@/features/submissions/service";
import { askTutor } from "@/features/ai/tutor";
import { compileSource } from "@/features/missions/compile";
import { parsePython } from "@/lib/server/python-ast";
import { db } from "@/lib/database/client";
import type { SessionUser } from "@/lib/server/session";

const run = Date.now().toString(36), mail = (n: string) => `${n}-${run}@codeflow.test`;
const user = (n: string) => registerLocal({ name: `Test ${n}`, email: mail(n), password: "correct-horse" });
const py = (source: string): Work => ({ language: "PYTHON", source, flowchart: null, answers: {} });
const flow = async (source: string): Promise<Work> => ({ language: "FLOWCHART", source: "", flowchart: (await compileSource(source, "python", parsePython)).flowchart, answers: {} });
const mission = (title: string) => db.mission.findFirstOrThrow({ where: { title, authorId: null }, include: { tasks: true } });
const xp = async (id: string) => (await db.studentProfile.findUniqueOrThrow({ where: { userId: id } })).xp;
let teacher: SessionUser, other: SessionUser, classId: string;
beforeAll(async () => {
  [teacher, other] = await Promise.all(["teacher", "other"].map(async (n) => db.user.update({ where: { id: (await user(n)).id }, data: { role: "TEACHER" } })));
  classId = (await db.class.create({ data: { name: `Class ${run}`, joinCode: `T${run}`.slice(-10).toUpperCase(), teacherId: teacher.id } })).id;
});
describe("authentication", () => {
  it("registers students only and rejects duplicates", async () => {
    const u = await user("dup");
    expect(u.role).toBe("STUDENT"); expect(u.passwordHash).not.toContain("correct-horse");
    await expect(registerLocal({ name: "Again", email: mail("dup").toUpperCase(), password: "correct-horse" })).rejects.toThrow("already exists");
  });
  it("checks passwords and disabled accounts", async () => {
    const u = await user("login");
    await expect(loginLocal(mail("login"), "correct-horse")).resolves.toMatchObject({ id: u.id });
    await expect(loginLocal(mail("login"), "wrong")).rejects.toThrow();
    await db.user.update({ where: { id: u.id }, data: { disabled: true } });
    await expect(loginLocal(mail("login"), "correct-horse")).rejects.toThrow();
  });
  it("resets a password once and ends old sessions", async () => {
    const u = await user("reset"), token = new URL((await createResetLink(mail("reset")))!).searchParams.get("token")!;
    await resetPassword(token, "a-new-password");
    await expect(resetPassword(token, "another-password")).rejects.toThrow();
    await expect(loginLocal(mail("reset"), "correct-horse")).rejects.toThrow();
    expect((await loginLocal(mail("reset"), "a-new-password")).sessionVersion).toBeGreaterThan(u.sessionVersion);
    expect(await createResetLink(mail("nobody"))).toBeNull();
    await expect(changePassword(u.id, "wrong", "third-password")).rejects.toThrow();
  });
});
describe("lessons", () => {
  it("hides answers, checks them on the server and awards XP once", async () => {
    const u = await user("lesson"), path = await getLearningPath(u.id), first = path[0].levels[0];
    expect(path[0].levels).toHaveLength(8); expect(path[0].levels[1].unlocked).toBe(false);
    const lesson = await getLessonFor(u.id, first.lessons[0].id);
    expect(JSON.stringify(lesson)).not.toMatch(/"answer"|"explain"/);
    const rows = await db.lessonContent.findMany({ where: { lessonId: lesson.id, kind: { in: ["quiz", "order"] } } });
    const answers = Object.fromEntries(rows.map((c) => { const b = c.body as { answer?: string; items?: string[] }; return [c.id, c.kind === "quiz" ? b.answer! : b.items!.join("|")]; }));
    await expect(completeLesson(u.id, lesson.id, {})).rejects.toThrow("Answer");
    expect((await checkLessonAnswer(u.id, lesson.id, rows[0].id, "nonsense")).correct).toBe(false);
    expect((await completeLesson(u.id, lesson.id, answers)).awards).toContainEqual({ reason: "LESSON", amount: 20 });
    const after = await xp(u.id);
    expect((await completeLesson(u.id, lesson.id, answers)).awards).toEqual([]);
    expect(await xp(u.id)).toBe(after);
    expect((await getLearningPath(u.id))[0].levels[0].done).toBe(1);
  });
  it("refuses locked levels", async () => {
    const u = await user("locked"), l = (await getLearningPath(u.id))[0].levels[4];
    await expect(getLessonFor(u.id, l.lessons[0].id)).rejects.toThrow("locked");
    await expect(submitWork(u.id, l.missions[0].id, py("print(1)"))).rejects.toThrow("locked");
  });
});
describe("missions and submissions", () => {
  it("grades, stores versions and awards XP exactly once, even in parallel", async () => {
    const u = await user("submit"), m = await mission("Sum of two numbers");
    const view = await getMissionFor(u.id, m.id);
    expect(view.solution).toBeNull(); expect(view.explanation).toBe("");
    const bad = await submitWork(u.id, m.id, await flow('a = float(input())\nb = float(input())\nprint(a - b)\n'));
    expect(bad).toMatchObject({ passed: false, awards: [] });
    const good = await flow('x = float(input())\ny = float(input())\nprint(x + y)\n');
    const [r1, r2] = await Promise.all([submitWork(u.id, m.id, good), submitWork(u.id, m.id, good)]);
    const all = [...r1.awards, ...r2.awards].map((a) => a.reason).filter((r) => r !== "DAILY");
    expect(all.sort()).toEqual(["ALL_TESTS", "CHALLENGE", "NO_HINTS"]);
    const s = await db.studentSubmission.findUniqueOrThrow({ where: { userId_missionId: { userId: u.id, missionId: m.id } }, include: { versions: { include: { results: true } } } });
    expect(s).toMatchObject({ attempts: 3, status: "PASSED", bestScore: 100 }); expect(s.versions).toHaveLength(3);
    expect(s.versions.every((v) => v.results.length === 3)).toBe(true);
    const events = await db.xpEvent.aggregate({ where: { userId: u.id }, _sum: { amount: true } });
    expect(await xp(u.id)).toBe(events._sum.amount);
    expect((await getMissionFor(u.id, m.id)).solution).not.toBeNull();
  });
  it("counts hints and removes the bonus", async () => {
    const u = await user("hint"), m = await mission("Rectangle area");
    expect((await revealHint(u.id, m.id)).hints).toHaveLength(1);
    const r = await submitWork(u.id, m.id, await flow("w = float(input())\nh = float(input())\nprint(w * h)\n"));
    expect(r.passed).toBe(true); expect(r.awards.map((a) => a.reason)).not.toContain("NO_HINTS");
  });
  it("requires a flowchart in Build mode and explains unsupported code", async () => {
    const u = await user("mode"), m = await mission("Rectangle area");
    await expect(submitWork(u.id, m.id, py("print(1)"))).rejects.toThrow("flowchart");
    const d = await mission("Prepare for school"), r = await submitWork(u.id, d.id, py("import os\nprint(1)"));
    expect(r.passed).toBe(false); expect(r.notes[0]).toContain("Line 1");
  });
  it("keeps drafts", async () => {
    const u = await user("draft"), d = await mission("Prepare for school");
    await saveDraft(u.id, d.id, py("print('hi')"));
    expect((await getMissionFor(u.id, d.id)).work).toMatchObject({ source: "print('hi')", status: "DRAFT", attempts: 0 });
  });
  it("Predict: answers appear only after submitting, and a second try is not hint-free", async () => {
    const u = await user("predict"), id = (await getLearningPath(u.id))[0].levels[0].missions.find((x) => x.mode === "PREDICT")!.id, tasks = await db.missionTask.findMany({ where: { missionId: id } });
    expect(JSON.stringify((await getMissionFor(u.id, id)).tasks)).not.toContain('"answer"');
    const wrong = await submitWork(u.id, id, { language: "FLOWCHART", source: "", flowchart: null, answers: {} });
    expect(wrong.passed).toBe(false); expect(wrong.tasks[0].answer).toBeDefined();
    const right = await submitWork(u.id, id, { language: "FLOWCHART", source: "", flowchart: null, answers: Object.fromEntries(tasks.map((t) => [t.id, t.answer])) });
    expect(right.passed).toBe(true); expect(right.awards.map((a) => a.reason)).not.toContain("NO_HINTS");
  });
  it("every seeded reference solution passes its own mission", async () => {
    const u = await user("solver"); await db.classStudent.create({ data: { classId, studentId: u.id } });
    const ms = await db.mission.findMany({ where: { authorId: null, mode: { in: ["BUILD", "CODE", "DEBUG"] } } });
    await db.assignment.createMany({ data: ms.map((m) => ({ missionId: m.id, classId, teacherId: teacher.id, studentId: u.id })) });
    const failed: string[] = [];
    for (const m of ms) { const r = await submitWork(u.id, m.id, m.mode === "BUILD" ? await flow(m.solutionPython) : { ...py(m.solutionJavascript), language: "JAVASCRIPT" }); if (!r.passed) failed.push(`${m.title}: ${r.notes.join(" ")}`); }
    expect(failed).toEqual([]);
  });
});
describe("teachers", () => {
  it("assigns a locked mission, tracks the result and resubmissions", async () => {
    const u = await user("assigned"), m = await db.mission.findFirstOrThrow({ where: { mode: "CODE", level: { position: 5 } } });
    await db.classStudent.create({ data: { classId, studentId: u.id } });
    await expect(getMissionFor(u.id, m.id)).rejects.toThrow("locked");
    const a = await db.assignment.create({ data: { missionId: m.id, classId, teacherId: teacher.id, dueAt: new Date(Date.now() - 1000) } });
    await submitWork(u.id, m.id, py("print('wrong')"));
    expect(await db.assignmentSubmission.findFirst({ where: { assignmentId: a.id, userId: u.id } })).toMatchObject({ status: "SUBMITTED", late: true, resubmissions: 0 });
    await submitWork(u.id, m.id, py(m.solutionPython));
    expect(await db.assignmentSubmission.findFirst({ where: { assignmentId: a.id, userId: u.id } })).toMatchObject({ status: "PASSED", resubmissions: 1 });
  });
  it("cannot reach classes or students of another teacher", async () => {
    const u = await user("private"); await db.classStudent.create({ data: { classId, studentId: u.id } });
    await expect(requireClass(other, classId)).rejects.toThrow(); await expect(requireStudent(other, u.id)).rejects.toThrow();
    await expect(requireStudent(teacher, u.id)).resolves.toMatchObject({ id: u.id });
    expect(await db.class.count({ where: { id: classId, ...classScope(other) } })).toBe(0);
  });
  it("creates content only when the solution works", async () => {
    const level = await db.learningLevel.findFirstOrThrow({ where: { position: 1 } }), base = { ...emptyMission(level.id), title: `Double ${run}`, problem: "Double a number." };
    await expect(saveMission(teacher.id, null, missionInput.parse({ ...base, solution: "import os" }))).rejects.toThrow();
    const { id } = await saveMission(teacher.id, null, missionInput.parse({ ...base, solution: "n = int(input())\nprint(n * 2)", tests: [{ inputs: ["4"], hidden: true }] }));
    expect(await db.testCase.findFirstOrThrow({ where: { missionId: id } })).toMatchObject({ expected: "8", hidden: true });
    await expect(getMissionFor((await user("nodraft")).id, id)).rejects.toThrow();
  });
  it("every seeded lesson and mission can be opened and saved in the editors without changes", async () => {
    const [ls, ms] = await Promise.all([db.lesson.findMany({ where: { authorId: null } }), db.mission.findMany({ where: { authorId: null }, include: { testCases: { orderBy: { position: "asc" } }, tasks: { orderBy: { position: "asc" } } } })]);
    for (const l of ls) { const before = await lessonDraft(l.id); await saveLesson(teacher.id, l.id, lessonInput.parse(before)); expect(await lessonDraft(l.id)).toEqual(before); }
    for (const m of ms) {
      const before = await missionDraft(m.id); await saveMission(teacher.id, m.id, missionInput.parse(before)); expect(await missionDraft(m.id), m.title).toEqual(before);
      const now = await db.mission.findUniqueOrThrow({ where: { id: m.id }, include: { testCases: { orderBy: { position: "asc" } }, tasks: { orderBy: { position: "asc" } } } });
      expect(now.testCases.map((t) => t.expected), m.title).toEqual(m.testCases.map((t) => t.expected)); expect(now.tasks.map((t) => t.answer), m.title).toEqual(m.tasks.map((t) => t.answer));
    }
  });
});
describe("analytics and tutor", () => {
  it("counts attempts, success and time", async () => {
    const u = await user("stats"), m = await mission("Rectangle area");
    await Promise.all([heartbeat(u.id), heartbeat(u.id)]);
    await submitWork(u.id, m.id, await flow("print(1)\n")); await submitWork(u.id, m.id, await flow("w = float(input())\nh = float(input())\nprint(w * h)\n"));
    const [[r], p] = await Promise.all([studentRows({ id: u.id }), performance({ id: u.id })]);
    expect(r).toMatchObject({ attempts: 2, missions: 1, passRate: 50, minutes: 0 }); expect(p.flowchart).toEqual({ rate: 50, total: 2 }); expect(p.levels[0].percent).toBeGreaterThan(0);
  });
  it("answers without an AI key and does not reveal the solution", async () => {
    const u = await user("tutor"), r = await askTutor(u.id, { question: "Why does my loop never stop?", language: "PYTHON", source: "i = 1\nwhile i < 5:\n    print(i)\n", flowchart: null });
    expect(r.source).toBe("built-in"); expect(r.reply).toContain("?"); expect(await db.aiTutorUsage.count({ where: { userId: u.id } })).toBe(0);
  });
});
describe("visitors without an account", () => {
  const solve = async (title: string) => { const m = await mission(title); return { m, work: await flow(m.solutionPython) }; };
  it("play level 1 only and leave nothing in the database", async () => {
    const levels = await getGuestLevels();
    expect(levels.map((l) => l.unlocked)).toEqual([true, ...levels.slice(1).map(() => false)]);
    const rows = await db.studentSubmission.count(), { m, work } = await solve("Sum of two numbers");
    const view = await getGuestMission(m.id); expect(JSON.stringify(view)).not.toContain(JSON.stringify(m.solutionPython).slice(1, -1));
    const r = await gradeGuestMission(m.id, work);
    expect(r).toMatchObject({ passed: true, awards: [] }); expect(r.tests.filter((t) => t.hidden).every((t) => t.expected === "" && !t.inputs.length)).toBe(true);
    expect(await gradeGuestMission(m.id, await flow("print(1)\n"))).toMatchObject({ passed: false, solution: null, explanation: "" });
    expect((await guestHints(m.id, 1)).hints).toHaveLength(1);
    expect(await db.studentSubmission.count()).toBe(rows);
  });
  it("cannot reach other levels", async () => {
    const { m, work } = await solve("Greeting program"), lesson = (await getGuestLevels())[1].lessons[0];
    await expect(getGuestMission(m.id)).rejects.toMatchObject({ status: 401 }); await expect(gradeGuestMission(m.id, work)).rejects.toMatchObject({ status: 401 });
    await expect(guestHints(m.id, 1)).rejects.toMatchObject({ status: 401 }); await expect(completeGuestLesson(lesson.id, {})).rejects.toMatchObject({ status: 401 });
  });
  it("can add earlier work to an account, graded again and only once", async () => {
    const u = await user("guest"), good = await solve("Sum of two numbers"), locked = await solve("Greeting program"), hinted = await solve("Rectangle area"), lie = await mission("The missing block"), lesson = (await getGuestLevels())[0].lessons[0];
    const input = { lessons: [{ id: lesson.id, answers: {} }], missions: [
      { id: good.m.id, passed: true, hints: 0, work: good.work }, { id: hinted.m.id, passed: true, hints: 2, work: hinted.work },
      { id: lie.id, passed: true, hints: 0, work: py("print(1)\n") }, { id: locked.m.id, passed: true, hints: 0, work: locked.work },
    ] };
    const r = await importGuestProgress(u.id, input);
    expect(r).toMatchObject({ lessons: 0, missions: 2 }); expect(await xp(u.id)).toBe(r.xp);
    expect(await db.xpEvent.count({ where: { userId: u.id, reason: "NO_HINTS" } })).toBe(1);
    expect(await db.studentSubmission.findMany({ where: { userId: u.id, passedAt: { not: null } } })).toHaveLength(2);
    const again = await importGuestProgress(u.id, { ...input, missions: input.missions.slice(0, 2) }); expect(again).toEqual({ xp: 0, lessons: 0, missions: 0 });
  });
});
