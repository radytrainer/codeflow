import { expect, test } from "@playwright/test";
import { answer, block, code, login, openMission, register } from "./helpers";

test("student learns, builds, runs and submits; teacher reviews and assigns; student completes the assignment", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const name = `Sok ${Date.now().toString(36)}`;
  let email = "";
  await test.step("1 register, log out, log in", async () => {
    email = await register(page, name);
    await page.getByRole("button", { name: "Log out" }).click(); await page.waitForURL("**/login");
    await login(page, email, "a-good-password");
    await expect(page.getByRole("heading", { name: "Welcome back, Sok" })).toBeVisible();
    await expect(page.getByTestId("xp")).toContainText("0 XP");
  });
  await test.step("2 open level 1", async () => {
    await expect(page.locator("[data-level='2']")).toHaveAttribute("data-state", "locked");
    await page.locator("[data-level='1'] a").click();
    await expect(page.getByRole("heading", { name: "1. Logic foundation" })).toBeVisible();
  });
  await test.step("3 complete a lesson", async () => {
    await page.getByRole("link", { name: /Flowchart symbols/ }).click();
    await expect(page.getByRole("button", { name: "Complete lesson" })).toBeDisabled();
    for (const q of await page.locator("[data-question=quiz]").all()) {
      for (const o of await q.getByRole("radio").all()) {
        await o.check(); const reply = page.waitForResponse("**/check"); await q.getByRole("button", { name: "Check answer" }).click();
        if ((await (await reply).json()).correct) break;
      }
    }
    await expect(page.locator("[data-question=order]")).toHaveCount(0);
    await page.getByRole("button", { name: "Complete lesson" }).click();
    await expect(page.getByText(/Lesson completed \+20/)).toBeVisible();
  });
  await test.step("4-6 create a flowchart and get Python and JavaScript", async () => {
    await openMission(page, "Sum of two numbers");
    await block(page, "input", { variable: "a", prompt: "First: " }); await block(page, "input", { variable: "b", prompt: "Second: " });
    await block(page, "process", { variable: "total", expression: "a + b" }); await block(page, "output", { expression: "total" });
    await page.getByRole("tab", { name: "Code", exact: true }).click();
    await expect.poll(() => code(page, "python")).toBe('a = float(input("First: "))\nb = float(input("Second: "))\ntotal = a + b\nprint(total)\n');
    await page.getByRole("tab", { name: "JavaScript" }).click();
    await expect.poll(() => code(page, "javascript")).toContain('Number(prompt("First: "))');
  });
  await test.step("7-8 run and step", async () => {
    await page.getByLabel("Speed").selectOption({ label: "Instant" });
    await page.getByRole("button", { name: "Run", exact: true }).click();
    await answer(page, "4"); await answer(page, "6");
    await expect(page.getByTestId("run-status")).toHaveText("Finished"); await expect(page.getByTestId("console")).toContainText("10");
    await expect(page.getByTestId("variables")).toContainText("total");
    await page.getByRole("button", { name: "Previous step" }).click(); await expect(page.getByTestId("run-status")).toHaveText("Paused");
    await page.getByRole("tab", { name: "History" }).click(); expect(await page.getByTestId("history").locator("li").count()).toBeGreaterThan(4);
  });
  await test.step("9-10 submit and receive XP", async () => {
    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByTestId("result")).toContainText("Mission passed"); await expect(page.getByTestId("result").getByText("Passed", { exact: true })).toHaveCount(3);
    await page.goto("/student"); await expect.poll(async () => Number(/(\d+) XP(?! to)/.exec(await page.getByTestId("xp").innerText())?.[1])).toBeGreaterThanOrEqual(170);
    await page.goto("/student/assignments"); await page.fill("[name=code]", "DEMO01"); await page.getByRole("button", { name: "Join class" }).click(); await expect(page.getByText("You joined Demo class.")).toBeVisible();
  });
  const teacher = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await test.step("11 teacher reviews the submission", async () => {
    await login(teacher, "teacher@codeflow.test"); await teacher.goto("/teacher/submissions");
    await teacher.getByRole("row", { name: new RegExp(name) }).getByRole("link").click();
    await expect(teacher.getByTestId("submitted-flowchart")).toBeVisible(); await expect(teacher.getByRole("cell", { name: "Passed" })).toHaveCount(3);
    await teacher.getByLabel("Feedback").fill("Clear variable names."); await teacher.getByRole("button", { name: "Send feedback" }).click(); await expect(teacher.getByText("Feedback sent.")).toBeVisible();
  });
  await test.step("12 teacher assigns a mission from a locked level", async () => {
    await teacher.goto("/teacher/assignments"); await teacher.getByRole("button", { name: "Assign a mission" }).click();
    await teacher.locator("[name=classId]").selectOption({ label: "Demo class" }); await teacher.locator("[name=studentId]").selectOption({ label: name }); await teacher.locator("[name=missionId]").selectOption({ label: "Rectangle perimeter" });
    await teacher.getByRole("button", { name: "Assign mission", exact: true }).click(); await expect(teacher.getByText("Mission assigned.")).toBeVisible();
  });
  await test.step("13 student completes the assignment in Python", async () => {
    await page.goto("/student/assignments"); await expect(page.getByText("1 to do")).toBeVisible(); await expect(page.locator("[data-assignment=todo]")).toContainText("Demo class"); await page.getByRole("link", { name: "Start" }).click(); await expect(page.getByRole("heading", { level: 1, name: "Rectangle perimeter" })).toBeVisible();
    const { typeCode } = await import("./helpers");
    await typeCode(page, "source-editor", 'w = float(input("Width: "))\nh = float(input("Height: "))\nprint("Perimeter:", 2 * (w + h))');
    await expect(page.getByTestId("converted-flowchart")).toContainText("Perimeter");
    await page.getByRole("button", { name: "Submit", exact: true }).click(); await expect(page.getByTestId("result")).toContainText("Mission passed");
    await page.goto("/student/assignments"); await expect(page.locator("[data-assignment=done]").filter({ hasText: "Rectangle perimeter" })).toBeVisible(); await expect(page.getByRole("progressbar", { name: "Assignments passed" })).toHaveAttribute("aria-valuenow", "100");
    await openMission(page, "Sum of two numbers"); await expect(page.getByText("Clear variable names.")).toBeVisible();
    await teacher.goto("/teacher/assignments"); await expect(teacher.getByRole("row", { name: new RegExp(name) })).toContainText("1 of 1");
  });
  await test.step("dashboard, learning path and challenges show the same progress", async () => {
    await page.goto("/student/challenges"); await expect(page.locator("[data-challenge=done]").filter({ hasText: "Sum of two numbers" }).getByRole("img", { name: "3 of 3 stars" })).toBeVisible(); await expect(page.getByText("1 of 18 crowns")).toBeVisible(); 
    await expect(page.locator("[data-challenge=locked] a")).toHaveCount(0);
    await page.goto("/student/learn"); const first = page.locator("[data-level='1']"); await expect(first.getByLabel("Done")).toHaveCount(1); await expect(page.locator("[data-level]")).toHaveCount(8); await expect(page.locator("[data-state=locked] a")).toHaveCount(0); 
    const go = first.getByRole("link", { name: /^Continue: / }), title = (await go.innerText()).replace("Continue: ", "").trim();
    await page.goto("/student"); await expect(page.getByRole("main").getByText(title, { exact: true })).toBeVisible(); 
    await page.getByRole("link", { name: "Continue", exact: true }).click(); await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  });
  await test.step("modes, progress, achievements, profile and leaderboard show the same progress", async () => {
    await page.goto("/student"); await expect(page.getByTestId("xp")).toBeVisible(); const xp = /(\d+) XP(?! to)/.exec(await page.getByTestId("xp").innerText())![1];
    await page.goto("/student/modes"); await expect(page.locator("[data-mode]")).toHaveCount(4); await expect(page.locator("[data-mode=BUILD]")).toContainText("1 of 24 passed");
    await page.goto("/student/progress"); await expect(page.getByRole("link", { name: /Build flowchart/ })).toContainText("100%"); const tip = page.getByRole("link", { name: /^Practise: / }), title = (await tip.innerText()).replace("Practise: ", "").trim();
    await tip.click(); await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await page.goto("/student/achievements"); await expect(page.locator("[data-badge]")).toHaveCount(8); await expect(page.getByRole("progressbar", { name: "Problem Solver" })).toHaveAttribute("aria-valuenow", "1");
    await page.goto("/student/profile"); const card = page.getByRole("region", { name: "Player card" }); await expect(card.getByRole("heading", { level: 1, name })).toBeVisible(); await expect(card).toContainText(xp);
    await page.getByRole("link", { name: /Demo class/ }).click(); await expect(page).toHaveURL(/leaderboard\?class=/); const me = page.locator("[data-place]").filter({ hasText: name }); await expect(me).toContainText("You"); await expect(me).toContainText(`${xp} XP`);
  });
  await test.step("mission map shows stars and the next mission", async () => {
    await page.goto("/student/missions"); const passed = page.locator("[data-mission=done]").filter({ hasText: "Sum of two numbers" });
    await expect(passed.getByRole("img", { name: "3 of 3 stars" })).toBeVisible(); await expect(page.locator("[data-world=locked] a")).toHaveCount(1); await expect(page.locator("[data-world=locked] a")).toContainText("Rectangle perimeter");
    await page.getByRole("link", { name: "Show list" }).click(); await page.getByLabel("Status").selectOption("done"); await page.getByRole("button", { name: "Filter" }).click();
    await expect(page.locator("main ul a")).toHaveCount(2); await page.getByRole("link", { name: "Show map" }).click(); await expect(page.locator("[data-world]")).toHaveCount(8);
  });
  await test.step("14 work is still there after logging out and in again", async () => {
    await page.goto("/student/workspace"); await block(page, "output", { expression: '"Kept"' });
    await page.getByRole("button", { name: "Save", exact: true }).click(); await page.getByLabel("Project name").fill("Kept project"); await page.getByRole("button", { name: "Save project" }).click(); await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.goto("/student"); await expect(page.getByTestId("xp")).toBeVisible(); const xp = await page.getByTestId("xp").innerText();
    await page.getByRole("button", { name: "Log out" }).click(); await page.waitForURL("**/login"); await login(page, email, "a-good-password");
    await expect(page.getByTestId("xp")).toHaveText(xp, { useInnerText: true });
    await page.goto("/student/workspace"); await page.getByRole("button", { name: "Open", exact: true }).click(); await page.getByRole("dialog").getByRole("button", { name: /Kept project/ }).first().click();
    await expect(page.locator("[data-flow-canvas]")).toContainText("Kept");
    await openMission(page, "Sum of two numbers"); await expect(page.locator("[data-flow-canvas] .react-flow__node")).not.toHaveCount(2);
  });
});
