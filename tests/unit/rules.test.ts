import { mapLayout } from "@/components/mission/map-layout";
import { generateKeyPair, SignJWT } from "jose";
import { describe, expect, it, vi } from "vitest";
import { askFromPrompt } from "@/features/missions/editor";
import { verifyFirebaseToken } from "@/features/authentication/service";
import { csv } from "@/features/analytics/service";
import { dailyGoals, dayOf, levelStates, missionRewards, nextStreak, playerLevel, visibleStreak, missionStars } from "@/features/gamification/rules";
vi.mock("@/lib/database/client", () => ({ db: {} }));
const day = (s: string) => new Date(`${s}T00:00:00Z`);
describe("XP and levels", () => {
  it("rewards accuracy and independence", () => {
    expect(missionRewards({ mode: "BUILD", kind: "PRACTICE" }, { passed: true, score: 100, hintsUsed: 0 })).toEqual(["MISSION", "ALL_TESTS", "NO_HINTS"]);
    expect(missionRewards({ mode: "BUILD", kind: "CHALLENGE" }, { passed: true, score: 100, hintsUsed: 1 })).toEqual(["CHALLENGE", "ALL_TESTS"]);
    expect(missionRewards({ mode: "PREDICT", kind: "PRACTICE" }, { passed: true, score: 100, hintsUsed: 0 })).toEqual(["MISSION", "NO_HINTS"]);
    expect(missionRewards({ mode: "ASSESSMENT", kind: "ASSESSMENT" }, { passed: true, score: 100, hintsUsed: 0 })).toEqual(["MISSION", "PERFECT_ASSESSMENT"]);
    expect(missionRewards({ mode: "BUILD", kind: "PRACTICE" }, { passed: false, score: 90, hintsUsed: 0 })).toEqual([]);
  });
  it("calculates player levels at the boundaries", () => {
    expect(playerLevel(0)).toMatchObject({ level: 1, percent: 0 });
    expect(playerLevel(99).level).toBe(1);
    expect(playerLevel(100)).toMatchObject({ level: 2, into: 0, needed: 300 });
    expect(playerLevel(400).level).toBe(3);
  });
});
describe("streaks", () => {
  it("continues, repeats and resets", () => {
    expect(nextStreak(null, 0, day("2026-03-10"))).toBe(1);
    expect(nextStreak(day("2026-03-10"), 4, day("2026-03-10"))).toBe(4);
    expect(nextStreak(day("2026-02-28"), 4, day("2026-03-01"))).toBe(5);
    expect(nextStreak(day("2026-03-08"), 4, day("2026-03-10"))).toBe(1);
  });
  it("shows zero after a missed day", () => {
    expect(visibleStreak(day("2026-03-09"), 3, day("2026-03-10"))).toBe(3);
    expect(visibleStreak(day("2026-03-08"), 3, day("2026-03-10"))).toBe(0);
  });
});
describe("level progress", () => {
  it("opens a level at the threshold", () => {
    const s = levelStates([{ total: 10, done: 10 }, { total: 10, done: 6 }, { total: 10, done: 0 }, { total: 10, done: 0 }], 60);
    expect(s.map((x) => x.state)).toEqual(["completed", "current", "available", "locked"]);
    expect(levelStates([{ total: 10, done: 5 }, { total: 10, done: 0 }], 60)[1].unlocked).toBe(false);
  });
  it("does not block on empty levels", () => expect(levelStates([{ total: 0, done: 0 }, { total: 2, done: 0 }], 60)[1].unlocked).toBe(true));
});
it("daily goals are stable for a day and never repeat", () => {
  const a = dailyGoals("u1", day("2026-03-10")).map((g) => g.key);
  expect(dailyGoals("u1", day("2026-03-10")).map((g) => g.key)).toEqual(a);
  for (let i = 0; i < 200; i++) expect(new Set(dailyGoals(`user-${i}`, dayOf()).map((g) => g.key)).size).toBe(3);
});
it("CSV quotes values and neutralises formulas", () => expect(csv([["=1+1", 'a "b"', -3, null]])).toBe('\uFEFF"\'=1+1","a ""b""","-3",""'));
it("recognises stored Predict questions", () => expect(["What will the program display? x", "How many loop repetitions run in total?", "Write the answer of each decision in", "What is the final value of total?", "Other"].map(askFromPrompt)).toEqual(["output", "iterations", "decisions", "var:total", null]));
describe("Firebase token verification", () => {
  const make = async (claims: Record<string, unknown>, o: { aud?: string; iss?: string; exp?: string } = {}) => {
    const { privateKey, publicKey } = await generateKeyPair("RS256", { extractable: true });
    const t = await new SignJWT(claims).setProtectedHeader({ alg: "RS256" }).setSubject("uid1").setIssuedAt().setAudience(o.aud ?? "proj").setIssuer(o.iss ?? "https://securetoken.google.com/proj").setExpirationTime(o.exp ?? "1h").sign(privateKey);
    return { t, key: async () => publicKey };
  };
  it("accepts a valid token", async () => { const { t, key } = await make({ email: "a@b.co" }); await expect(verifyFirebaseToken(t, "proj", key as never)).resolves.toBeTruthy(); });
  it.each([[{ aud: "other" }], [{ iss: "https://evil.example" }], [{ exp: "-1h" }]])("rejects %j", async (o) => { const { t, key } = await make({ email: "a@b.co" }, o); await expect(verifyFirebaseToken(t, "proj", key as never)).rejects.toThrow(); });
  it("rejects a token signed with another key", async () => { const { t } = await make({ email: "a@b.co" }), other = await make({}); await expect(verifyFirebaseToken(t, "proj", other.key as never)).rejects.toThrow(); });
});

describe("mission map", () => {
  it("gives a star for passing, a full score and no hints", () => {
    expect(missionStars({ passed: false, bestScore: 80, withoutHints: false })).toBe(0);
    expect(missionStars({ passed: true, bestScore: 75, withoutHints: false })).toBe(1);
    expect(missionStars({ passed: true, bestScore: 100, withoutHints: false })).toBe(2);
    expect(missionStars({ passed: true, bestScore: 100, withoutHints: true })).toBe(3);
  });
  it("places any number of stops without overlap and joins the worlds", () => {
    for (const perRow of [3, 5]) {
      let exit: number | undefined;
      for (let n = 1; n <= 30; n++) {
        const m = mapLayout(n, perRow, exit);
        expect(m.points).toHaveLength(n); expect(m.segments).toHaveLength(n + 1);
        if (exit !== undefined) expect(m.segments[0].startsWith(`M${exit} 0C`)).toBe(true);
        for (const p of m.points) { expect(p.x).toBeGreaterThan(10); expect(p.x).toBeLessThan(90); expect(p.y).toBeLessThan(m.height); }
        m.points.forEach((p, i) => m.points.slice(i + 1).forEach((q) => expect(Math.abs(p.y - q.y) > 120 || Math.abs(p.x - q.x) > (perRow === 3 ? 30 : 19)).toBe(true)));
        exit = m.exitX;
      }
    }
  });
});
