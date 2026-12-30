import { expect, type Page, test } from "@playwright/test";
import { answer, block, code, login, openMission, register, typeCode } from "./helpers";

test("access rules are enforced by pages and API", async ({ page, request }) => {
  for (const p of ["/student", "/teacher", "/admin"]) { await page.goto(p); await expect(page).toHaveURL(/\/login$/); }
  expect((await request.post("/api/teacher/classes", { data: { name: "x" } })).status()).toBe(401);
  await register(page);
  for (const p of ["/teacher", "/admin/users", "/teacher/missions/new"]) { await page.goto(p); await expect(page).toHaveURL(/\/student$/); }
  const call = (url: string, method: string, data: object = {}) => page.request.fetch(url, { method, data });
  expect((await call("/api/teacher/classes", "POST", { name: "Mine" })).status()).toBe(403);
  expect((await call("/api/admin/settings", "PUT", {})).status()).toBe(403);
  expect((await page.request.get("/api/teacher/reports")).status()).toBe(403);
  expect((await page.request.post("/api/projects", { data: { name: "x", language: "PYTHON" }, headers: { origin: "https://evil.example" } })).status()).toBe(403);
  await page.request.post("/api/auth/logout", { data: {} }); await login(page, "teacher@codeflow.test"); await page.goto("/admin"); await expect(page).toHaveURL(/\/teacher$/);
  expect((await call("/api/admin/settings", "PUT", {})).status()).toBe(403);
});
test("code workspace runs real Python and JavaScript, asks for input and stops infinite loops", async ({ page }) => {
  await register(page); await page.goto("/student/code");
  await typeCode(page, "source-editor", 'name = input("Name: ")\nfor i in range(2):\n    print("Hi", name, i)');
  // The first conversion downloads and starts Python, which is slow on a busy computer.
  const started = Date.now(); await expect(page.getByTestId("converted-flowchart")).toBeVisible({ timeout: 45_000 }); console.log(`Python was ready after ${Date.now() - started} ms`);
  await page.getByRole("button", { name: "Run code" }).click(); await answer(page, "Dara");
  await expect(page.getByTestId("console")).toContainText("Hi Dara 1");
  await page.getByRole("tab", { name: "Step through" }).click(); await page.getByRole("button", { name: "Next step" }).click(); await expect(page.getByTestId("run-status")).toHaveText("Paused");
  await typeCode(page, "source-editor", "import os\nprint(len(os.sep) + 1)"); await expect(page.getByTestId("parse-errors")).toContainText("Line 1");
  await page.getByRole("button", { name: "Run code" }).click(); await expect(page.getByTestId("console")).toContainText("2");
  await page.getByLabel("Programming language").selectOption("javascript"); await typeCode(page, "source-editor", "let n = 1;\nwhile (n > 0) { n = n + 1; }");
  await page.getByRole("button", { name: "Run code" }).click(); await expect(page.getByTestId("console")).toContainText("infinite loop", { timeout: 25_000 });
  await typeCode(page, "source-editor", 'fetch("/api/projects").then(() => console.log("LEAK")).catch(() => console.log("blocked"));\nconsole.log(typeof fetch);');
  await page.getByRole("button", { name: "Run code" }).click(); await expect(page.getByTestId("console")).toContainText(/Program finished|not/); await expect(page.getByTestId("console")).not.toContainText("LEAK");
});
test("editor: decision, undo, redo, duplicate, delete, save, reopen, export and import", async ({ page }) => {
  await register(page); await page.goto("/student/workspace");
  await block(page, "input", { variable: "score" }); await block(page, "decision", { condition: "score >= 50" });
  await block(page, "output", { expression: '"PASS"' });
  await page.getByRole("tab", { name: /^Code/ }).click();
  await expect.poll(() => code(page, "python")).toContain("if score >= 50:\n    print(\"PASS\")");
  const nodes = page.locator("[data-flow-canvas] .react-flow__node"); await expect(nodes).toHaveCount(5);
  await page.getByRole("button", { name: "Undo" }).click(); await page.getByRole("button", { name: "Undo" }).click(); await expect(nodes).toHaveCount(4);
  await page.getByRole("button", { name: "Redo" }).click(); await expect(nodes).toHaveCount(5);
  await nodes.filter({ hasText: "Input" }).click(); await page.keyboard.press("Control+d"); await expect(nodes).toHaveCount(6); await page.keyboard.press("Delete"); await expect(nodes).toHaveCount(5);
  await page.getByRole("button", { name: "Save", exact: true }).click(); await page.getByLabel("Project name").fill("My decision"); await page.getByRole("button", { name: "Save project" }).click(); await expect(page.getByTestId("project-name")).toHaveText("My decision");
  const dl = page.waitForEvent("download"); await page.getByRole("button", { name: "Export JSON" }).click(); const file = await (await dl).path();
  const png = page.waitForEvent("download"); await page.getByRole("button", { name: "Export PNG" }).click(); expect((await png).suggestedFilename()).toBe("My decision.png");
  await page.getByRole("button", { name: "Clear canvas" }).click(); await page.getByRole("dialog").getByRole("button", { name: "Clear canvas" }).click(); await expect(nodes).toHaveCount(2);
  await page.getByLabel("Flowchart file").setInputFiles({ name: "x.json", mimeType: "application/json", buffer: Buffer.from('{"nodes":1}') }); await expect(page.getByText("not a CodeFlow flowchart")).toBeVisible();
  await page.getByLabel("Flowchart file").setInputFiles(file); await expect(nodes).toHaveCount(5);
  await page.reload(); await page.getByRole("button", { name: "Open", exact: true }).click(); await page.getByRole("button", { name: /My decision/ }).first().click(); await expect(nodes).toHaveCount(5);
  await page.getByRole("button", { name: "Tutor" }).click(); await page.getByRole("button", { name: "Explain my program line by line" }).click(); await expect(page.getByText("Built-in tutor")).toBeVisible();
});
test("connecting blocks by dragging a line", async ({ page }) => {
  await register(page); await page.goto("/student/workspace"); const c = page.locator("[data-flow-canvas]");
  const from = c.locator(".react-flow__node-start .react-flow__handle"), to = c.locator(".react-flow__node-end .react-flow__handle"); await expect(from).toBeVisible();
  await page.waitForTimeout(500); const a = (await from.boundingBox())!, b = (await to.boundingBox())!;
  await page.mouse.move(a.x + 6, a.y + 6); await page.mouse.down(); await page.mouse.move(b.x + 6, b.y - 20, { steps: 8 }); await page.mouse.move(b.x + 6, b.y + 6, { steps: 4 }); await page.mouse.up();
  await expect(c.locator(".react-flow__edge")).toHaveCount(1); await page.getByRole("button", { name: "Validate flowchart" }).click(); await expect(page.getByText("The flowchart is valid.")).toBeVisible();
  const warnings: string[] = []; page.on("console", (m) => { if (m.text().includes("React Flow")) warnings.push(m.text()); });
  const end = c.locator(".react-flow__node-end"), was = (await end.boundingBox())!; await page.mouse.move(was.x + 30, was.y + 15); await page.mouse.down(); await page.mouse.move(was.x + 150, was.y + 40, { steps: 10 }); await page.mouse.up();
  const now = (await end.boundingBox())!; expect(now.x - was.x).toBeGreaterThan(80); await expect(c.locator(".react-flow__edge")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo" }).click(); await expect.poll(async () => Math.abs((await end.boundingBox())!.x - was.x)).toBeLessThan(3); expect(warnings).toEqual([]);
});
test("debug and predict missions", async ({ page }) => {
  await register(page); await openMission(page, "Prepare for school");
  await page.getByRole("button", { name: /Show hint 1/ }).click(); await expect(page.getByText("Run the flowchart and compare")).toBeVisible();
  await page.getByRole("button", { name: "Submit", exact: true }).click(); await expect(page.getByTestId("result")).toContainText("Not there yet");
  await page.getByLabel("Repair it as").selectOption("PYTHON"); await typeCode(page, "source-editor", ["Wake up", "Get dressed", "Eat breakfast", "Pack bag", "Leave home"].map((x) => `print("${x}")`).join("\n"));
  await page.getByRole("button", { name: "Submit", exact: true }).click(); await expect(page.getByTestId("result")).toContainText("Mission passed");
  await page.goto("/student/missions?mode=PREDICT"); await page.locator("main ul a").first().click(); await expect(page.locator("[data-task]").first()).toBeVisible();
  for (const t of await page.locator("[data-task=text] textarea").all()) await t.fill("definitely wrong"); for (const t of await page.locator("[data-task=choice]").all()) await t.getByRole("radio").first().check();
  await page.getByRole("button", { name: "Submit answers" }).click(); await expect(page.getByTestId("result")).toBeVisible(); await expect(page.getByText("Answer:").first()).toBeVisible();
});
test("teacher creates a mission, a lesson and a class, and exports a report", async ({ page }) => {
  await login(page, "teacher@codeflow.test"); const id = Date.now().toString(36);
  await page.goto("/teacher/missions/new"); await page.fill("[name=title]", `Triple ${id}`); await page.fill("[name=problem]", "Ask for a number and show three times its value.");
  await typeCode(page, "solution-editor", "n = int(input())\nprint(n * 3"); await page.getByLabel("Input of test 1").fill("5"); await page.getByRole("button", { name: "Save mission" }).click(); await expect(page.getByRole("alert").filter({ hasText: "solution" })).toBeVisible();
  await typeCode(page, "solution-editor", "n = int(input())\nprint(n * 3)"); await page.getByRole("button", { name: "Save mission" }).click(); await expect(page).toHaveURL(/missions\/c\w+$/);
  await page.goto("/teacher/missions"); await expect(page.getByRole("row", { name: new RegExp(`Triple ${id}`) })).toContainText("Draft");
  await page.goto("/teacher/lessons/new"); await page.fill("[name=title]", `Lesson ${id}`); await page.getByLabel("Heading").fill("Hello"); await page.getByLabel("Text", { exact: true }).fill("Some text."); await page.getByRole("button", { name: "Save lesson" }).click(); await expect(page).toHaveURL(/lessons\/c\w+$/);
  await page.goto("/teacher/classes"); await page.getByRole("button", { name: "Create class" }).click(); await page.getByRole("dialog").getByLabel("Name").fill(`Class ${id}`); await page.getByRole("dialog").getByRole("button", { name: "Create class" }).click();
  await expect(page.getByTestId("join-code")).toHaveText(/^[A-Z2-9]{6}$/); await page.getByLabel("Add a student by email").fill("student@codeflow.test"); await page.getByRole("button", { name: "Add student" }).click(); await expect(page.getByRole("link", { name: "Demo Student" })).toBeVisible();
  const dl = page.waitForEvent("download"); await page.getByRole("link", { name: "Export CSV" }).click(); expect((await dl).suggestedFilename()).toBe("codeflow-report.csv");
});
test("administrator changes a role and disables an account", async ({ page, browser }) => {
  const other = await (await browser.newContext()).newPage(), email = await register(other, "Role Person");
  await login(page, "admin@codeflow.test"); await page.goto(`/admin/users?q=${encodeURIComponent(email)}`);
  await page.getByLabel("Role of Role Person").selectOption("TEACHER"); await page.getByRole("button", { name: "Change role" }).click(); await expect(page.getByText("is now teacher")).toBeVisible();
  await other.goto("/student"); await expect(other).toHaveURL(/\/teacher$/);
  await page.getByRole("button", { name: "Disable" }).click(); await page.getByRole("button", { name: "Disable access" }).click(); await expect(page.getByText("Access disabled.")).toBeVisible();
  await other.goto("/teacher"); await expect(other).toHaveURL(/\/login$/);
});
test("side menu shows progress, becomes small and remembers it", async ({ page }) => {
  await register(page); await page.setViewportSize({ width: 1440, height: 905 }); const menu = page.getByRole("complementary"), nav = menu.getByRole("navigation", { name: "Main" });
  await expect(menu).toContainText("Level 1, 0 of 100 XP"); await expect(nav.getByRole("link", { name: "Settings" })).toBeInViewport({ ratio: 1 });
  await nav.getByRole("link", { name: "Learning path" }).click(); await expect(nav.locator("[aria-current=page]")).toHaveAccessibleName("Learning path");
  await page.getByRole("button", { name: "Make the menu smaller" }).click(); await expect.poll(async () => (await menu.boundingBox())!.width).toBe(76);
  await nav.getByRole("link", { name: "Achievements" }).hover(); await expect(page.getByRole("tooltip")).toHaveText("Achievements"); expect(await nav.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  await page.reload(); await expect(page.getByRole("button", { name: "Make the menu wider" })).toBeVisible(); await nav.getByRole("link", { name: "Missions" }).click(); await expect(page.getByRole("heading", { level: 1, name: "Missions" })).toBeVisible();
});
test("settings save at once, come back after an error, and the password can be changed", async ({ page }) => {
  await register(page); await page.goto("/student/settings");
  const js = page.getByRole("radio", { name: "JavaScript" }), python = page.getByRole("radio", { name: "Python" }), board = page.getByRole("switch", { name: /Show me on the leaderboard/ });
  await expect(python).toBeChecked(); await expect(board).toBeChecked();
  await page.route("**/api/account", (r) => r.abort()); await page.getByText("JavaScript", { exact: true }).click(); await expect(page.getByRole("main").getByRole("alert")).toBeVisible(); await expect(python).toBeChecked(); await page.unroute("**/api/account");
  const saved = () => page.waitForResponse((r) => r.url().endsWith("/api/account") && r.ok());
  await Promise.all([saved(), page.getByText("JavaScript", { exact: true }).click()]); await expect(js).toBeChecked();
  await expect(board).toHaveAttribute("aria-busy", "false"); await Promise.all([saved(), board.click()]); await expect(page.getByText("You are not on their list.")).toBeVisible();
  await page.getByText("Dark", { exact: true }).click(); await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload(); await expect(js).toBeChecked(); await expect(board).not.toBeChecked(); await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await page.fill("[name=current]", "not-my-password"); await page.fill("[name=password]", "another-good-one"); await page.getByRole("button", { name: "Change password" }).click(); await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
  await page.fill("[name=current]", "a-good-password"); await page.getByRole("button", { name: "Change password" }).click(); await expect(page.getByText("Password changed.")).toBeVisible(); await expect(page.locator("[name=password]")).toHaveValue("");
});
test("code editor: fast typing, indent, shortcuts, translation and panels", async ({ page }) => {
  await page.goto("/code"); const editor = page.getByTestId("source-editor").locator(".monaco-editor").first(), text = () => page.evaluate(() => (window as unknown as { monaco: { editor: { getEditors(): { getValue(): string }[] } } }).monaco.editor.getEditors()[0].getValue());
  await editor.click(); await page.keyboard.type('name = input("Name: ")\nif name:\nprint("Hi", name)'); expect(await text()).toBe('name = input("Name: ")\nif name:\n    print("Hi", name)');
  await page.keyboard.press("Control+Enter"); await answer(page, "Dara"); await expect(page.getByTestId("console")).toContainText(/Name: Dara\s*Hi Dara/);
  await expect(page.getByTestId("converted-flowchart")).toBeVisible({ timeout: 45_000 }); await editor.click(); await page.keyboard.press("Control+End"); await page.keyboard.type("\nwhile >"); await expect(page.getByTestId("parse-errors")).toContainText("Line 4"); await expect(page.getByTestId("converted-flowchart")).toBeVisible();
  const python = "# My note\nx = 1\nprint(x)"; await typeCode(page, "source-editor", python); await expect(page.getByText("Converted", { exact: true })).toBeVisible();
  await page.getByLabel("Programming language").selectOption("javascript"); await expect.poll(text).toContain("console.log(x)"); await page.getByLabel("Programming language").selectOption("python"); await expect.poll(text).toBe(python);
  await editor.click(); await page.keyboard.press("Control+s"); await page.getByLabel("Project name").fill("Shortcut"); await page.keyboard.press("Enter"); await expect(page.getByTestId("project-name")).toHaveText("Shortcut");
  const width = async () => (await editor.boundingBox())!.width, before = await width(); await page.getByRole("separator", { name: "Width of the code" }).press("ArrowLeft"); await expect.poll(width).toBeLessThan(before);
  await page.getByRole("button", { name: "Show or hide flowchart" }).click(); await expect(page.getByTestId("converted-flowchart")).toBeHidden(); await expect.poll(width).toBeGreaterThan(before);
});
test("stepping explains every block and shows how variables change", async ({ page }) => {
  await page.goto("/code"); await expect(page.getByTestId("source-editor").locator(".monaco-editor").first()).toBeVisible(); await page.getByLabel("Programming language").selectOption("javascript");
  await typeCode(page, "source-editor", 'let a = Number(prompt("Number: "));\na = a * 2;\nif (a >= 10) console.log("yes");'); await expect(page.getByText("Converted", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Step through" }).click(); const next = page.getByRole("button", { name: "Next step" }), popup = page.getByTestId("step-popup"), a = page.locator("[data-variable=a]");
  await next.click(); await next.click(); await expect(popup).toContainText("The program waits for you."); await answer(page, "5"); await expect(popup).toContainText("Create the variable a and store 5 in it."); await expect(a).toHaveAttribute("data-changed", "true");
  await next.click(); await expect(popup).toContainText("5 * 2 = 10"); await expect(popup).toContainText("a was 5. Now it is 10."); await expect(a).toHaveText("a510");
  await next.click(); await expect(popup).toContainText("so follow the TRUE arrow"); await expect(a).toHaveAttribute("data-changed", "false"); await next.click(); await expect(popup).toContainText("yes");
  await page.getByRole("button", { name: "Previous step" }).click(); await expect(popup).toContainText("10 >= 10"); await page.getByRole("button", { name: "Explain steps" }).click(); await expect(popup).toHaveCount(0); await expect(a).toBeVisible();
});
test("visitor draws and codes without an account, saves in the browser and keeps the project after login", async ({ page }) => {
  await page.goto("/"); await page.getByRole("link", { name: "Draw a flowchart" }).click(); await expect(page).toHaveURL(/\/workspace$/);
  const nodes = page.locator("[data-flow-canvas] .react-flow__node"), requests: string[] = []; page.on("request", (r) => { if (r.url().includes("/api/")) requests.push(r.url()); });
  await block(page, "output", { expression: '"Free"' }); await expect(nodes).toHaveCount(3);
  await page.getByRole("link", { name: "Log in" }).click(); await expect(page.getByRole("dialog")).toContainText("Discard unsaved changes?"); await page.keyboard.press("Escape"); await expect(page).toHaveURL(/\/workspace$/); await expect(nodes).toHaveCount(3);
  await page.getByRole("button", { name: "Save", exact: true }).click(); await page.getByLabel("Project name").fill("Visitor drawing"); await page.getByRole("button", { name: "Save project" }).click(); await expect(page.getByTestId("project-name")).toHaveText("Visitor drawing");
  await page.reload(); await expect(nodes).toHaveCount(2); await page.getByRole("button", { name: "Open", exact: true }).click(); await page.getByRole("button", { name: /^Visitor drawing/ }).click(); await expect(nodes).toHaveCount(3); expect(requests).toEqual([]);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Code" }).click(); await expect(page.getByRole("heading", { level: 1, name: "Code workspace" })).toBeVisible();
  await page.getByLabel("Programming language").selectOption("javascript"); await typeCode(page, "source-editor", 'console.log("Free " + (20 + 3));'); await page.getByRole("button", { name: "Run code" }).click(); await expect(page.getByTestId("console")).toContainText("Free 23"); await expect(page.getByTestId("converted-flowchart")).toBeVisible();
  await login(page, "teacher@codeflow.test"); await page.goto("/workspace"); await expect(page).toHaveURL(/\/teacher\/workspace$/);
  await page.getByRole("button", { name: "Open", exact: true }).click(); await page.getByRole("button", { name: /^Visitor drawing/ }).last().click(); await expect(nodes).toHaveCount(3); await expect(page.getByTestId("project-name")).toContainText("not saved");
  await page.getByRole("button", { name: "Save", exact: true }).click(); await expect(page.getByLabel("Project name")).toHaveValue("Visitor drawing"); const saved = page.waitForResponse((r) => r.url().endsWith("/api/projects") && r.request().method() === "POST"); await page.getByRole("button", { name: "Save project" }).click(); expect((await saved).ok()).toBe(true); await expect(page.getByTestId("project-name")).toHaveText("Visitor drawing");
});
test("phone: views switch and pages do not scroll sideways", async ({ browser }) => {
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })).newPage(); await register(page);
  for (const p of ["/student", "/student/learn", "/student/missions", "/student/leaderboard", "/student/modes", "/student/progress", "/student/achievements", "/student/profile", "/student/challenges", "/student/settings", "/student/assignments", "/student/workspace", "/", "/workspace", "/code", "/features", "/how-it-works", "/learning-paths", "/about"]) { await page.goto(p); expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), p).toBeLessThanOrEqual(0); }
  await page.goto("/student/workspace"); await page.getByRole("tab", { name: "Blocks" }).click(); await page.locator("[data-block=output]").click();
  await expect(page.locator("[data-flow-canvas] .react-flow__node")).toHaveCount(3); await page.getByRole("tab", { name: "Code", exact: true }).click(); await expect(page.locator("[data-prop=expression]")).toBeVisible();
  await page.getByRole("button", { name: "Open menu" }).click(); await page.getByRole("dialog").getByRole("link", { name: "Missions" }).click(); await expect(page.getByRole("heading", { name: "Missions" })).toBeVisible();
});
/** Opens every page of one role in dark mode and collects errors. One test per role, because all pages together take over a minute. */
const opens = (role: string, run: (page: Page, visit: (ps: string[]) => Promise<void>) => Promise<void>) => test(`every ${role} page opens without errors`, async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`)); page.on("console", (m) => { if (m.type() === "error") errors.push(`${page.url()} ${m.text()}`); });
  const visit = async (ps: string[]) => { for (const p of ps) { const r = await page.goto(p); expect(r!.status(), p).toBe(200); await expect(page.locator("h1").first(), p).toBeVisible(); } };
  await run(page, visit); expect(errors).toEqual([]);
});
opens("public", async (page, visit) => {
  await visit(["/about"]); await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page"); await visit(["/learning-paths"]); await expect(page.locator("[data-level]")).toHaveCount(8);
  await visit(["/", "/workspace", "/code", "/features", "/how-it-works", "/login", "/register", "/forgot-password", "/reset-password"]);
});
opens("student", async (page, visit) => {
  await login(page, "student@codeflow.test"); await visit(["", "learn", "missions", "modes", "workspace", "code", "challenges", "achievements", "leaderboard", "progress", "assignments", "profile", "settings"].map((p) => `/student/${p}`.replace(/\/$/, "")));
});
opens("teacher", async (page, visit) => {
  await login(page, "teacher@codeflow.test"); await visit(["", "classes", "students", "levels", "lessons", "missions", "assignments", "submissions", "analytics", "reports", "workspace", "code", "settings"].map((p) => `/teacher/${p}`.replace(/\/$/, "")));
});
opens("administrator", async (page, visit) => {
  await login(page, "admin@codeflow.test"); await visit(["", "users", "courses", "content", "settings"].map((p) => `/admin/${p}`.replace(/\/$/, "")));
});
test("full screen gives the canvas the whole window and closes after submitting", async ({ page }) => {
  await register(page); await openMission(page, "Make a cup of coffee"); const canvas = page.locator("[data-flow-canvas]"), before = (await canvas.boundingBox())!;
  await page.getByRole("button", { name: "Full screen" }).click(); await page.waitForTimeout(600); await expect(page.getByText("Hide problem")).toBeVisible();
  const box = (await canvas.boundingBox())!; expect(box.width * box.height).toBeGreaterThan(before.width * before.height * 1.5);
  await page.getByRole("button", { name: "Show or hide blocks" }).click(); await page.getByRole("button", { name: "Show or hide console" }).click(); const view = page.viewportSize()!; expect((await canvas.boundingBox())!.width).toBe(view.width);
  await page.getByRole("button", { name: "Show or hide blocks" }).click();
  for (const t of ["Boil water", "Add coffee", "Pour water", "Enjoy"]) await block(page, "output", { expression: `"${t}"` });
  await page.getByRole("button", { name: "Submit", exact: true }).click(); await expect(page.getByTestId("result")).toContainText("Mission passed"); await expect(page.getByRole("button", { name: "Full screen" })).toBeVisible();
});
test("login page shows a wrong password and can reveal the characters", async ({ page }) => {
  await page.goto("/login"); await page.fill("[name=email]", "student@codeflow.test"); await page.fill("[name=password]", "not-the-password"); await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("not correct"); await expect(page.locator("[name=email]")).toHaveValue("student@codeflow.test");
  const field = page.locator("[name=password]"); await page.getByRole("button", { name: "Show the characters" }).click(); await expect(field).toHaveAttribute("type", "text"); await expect(field).toHaveValue("not-the-password"); await page.getByRole("button", { name: "Hide the characters" }).click(); await expect(field).toHaveAttribute("type", "password");
});
test("visitor plays level 1 without an account, must log in for level 2 and keeps the progress", async ({ page }) => {
  await page.goto("/"); await expect(page.locator("[data-world]")).toHaveCount(2); await page.getByRole("link", { name: "Play now" }).click();
  await expect(page.locator("[data-world=open]")).toHaveCount(1); await expect(page.locator("[data-world=locked]")).toHaveCount(7); await expect(page.getByRole("region", { name: "Next stop" }).getByRole("link", { name: "Play" })).toHaveAttribute("href", /\/missions\/.+/);
  await page.locator("[data-world=open]").getByRole("link", { name: /Lessons/ }).click(); await expect(page.getByRole("button", { name: "Complete lesson" })).toBeVisible();
  await page.goto("/missions"); await page.locator("[data-world=open]").getByRole("link", { name: "Make a cup of coffee" }).click();
  for (const t of ["Boil water", "Add coffee"]) await block(page, "output", { expression: `"${t}"` });
  await expect(page.getByText("Saved in this browser")).toBeVisible(); await page.reload(); await expect(page.locator("[data-flow-canvas] .react-flow__node")).toHaveCount(4);
  await page.locator("[data-flow-canvas] .react-flow__node").filter({ hasText: "Add coffee" }).click();
  for (const t of ["Pour water", "Enjoy"]) await block(page, "output", { expression: `"${t}"` });
  await page.getByRole("button", { name: "Submit", exact: true }).click(); await expect(page.getByTestId("result")).toContainText("Mission passed"); await expect(page.getByText("Your progress is only in this browser.")).toBeVisible();
  await page.goto("/missions"); await expect(page.locator("[data-mission=done]").getByRole("img", { name: "3 of 3 stars" })).toBeVisible();
  await page.locator("[data-world=locked]").first().getByRole("link", { name: /Greeting program/ }).click(); await expect(page).toHaveURL(/\/login$/);
  await register(page); const ask = page.getByRole("dialog", { name: "Add your earlier progress?" }); await expect(ask).toContainText("0 lessons and 1 mission");
  await ask.getByRole("button", { name: "Yes, add it to my account" }).click(); await expect(page.getByText(/Progress saved\. \+\d+ XP/)).toBeVisible(); await expect(page).toHaveURL(/\/student\/missions$/);
  await expect(page.locator("[data-mission=done]")).toContainText("Make a cup of coffee"); await page.reload(); await expect(page.locator("[data-mission=done]")).toHaveCount(1); await expect(page.getByRole("dialog")).toHaveCount(0);
});
test("a Khmer browser gets Khmer pages, lessons and explanations, and the reader can switch", async ({ browser }) => {
  const page = await (await browser.newContext({ locale: "km-KH" })).newPage(), html = page.locator("html"), h1 = page.locator("h1").first();
  await page.goto("/"); await expect(html).toHaveAttribute("lang", "km"); await expect(h1).toHaveText("មើលឃើញតក្កវិជ្ជា មុនពេលសរសេរកូដ");
  await page.locator("[data-language=en]").click(); await expect(h1).toHaveText("See the logic before you write the code"); await expect(html).toHaveAttribute("lang", "en"); await page.reload(); await expect(html).toHaveAttribute("lang", "en");
  await page.locator("[data-language=km]").click(); await expect(h1).toContainText("តក្កវិជ្ជា");
  // The answers are checked with the English originals.
  await page.goto("/missions"); await page.locator("[data-world=open] a[href*='/lessons/']").first().click();
  const order = page.locator("[data-question=order]"), quiz = page.locator("[data-question=quiz]"), steps = ["ដោះសោទូរសព្ទ", "បើកកម្មវិធីផ្ញើសារ", "ជ្រើសរើសអ្នកទទួល", "វាយសារ", "ចុចផ្ញើ"]; await expect(order).toBeVisible();
  for (const [i, t] of steps.entries()) for (let k = 0; k < 5; k++) { const now = await order.locator("li").allInnerTexts(); if (now.findIndex((x) => x.includes(t)) <= i) break; await page.getByRole("button", { name: `រំកិលឡើង៖ ${t}` }).click(); }
  await order.getByRole("button", { name: "ពិនិត្យចម្លើយ" }).click(); await expect(order).toContainText("លំដាប់ត្រឹមត្រូវហើយ។");
  await quiz.getByRole("radio", { name: "បញ្ជីជំហានតាមលំដាប់ដែលដោះស្រាយបញ្ហាមួយ" }).check(); await quiz.getByRole("button", { name: "ពិនិត្យចម្លើយ" }).click(); await page.getByRole("button", { name: "បញ្ចប់មេរៀន", exact: true }).click(); await expect(page.getByText("បានបញ្ចប់មេរៀន។")).toBeVisible();
  await page.goto("/missions"); await page.locator("[data-world=open]").getByRole("link", { name: "ឆុងកាហ្វេមួយពែង" }).click();
  await block(page, "output", { expression: '"Boil water"' }); await page.getByRole("button", { name: "ដាក់ស្នាដៃ", exact: true }).click(); await expect(page.getByTestId("result")).toContainText("មិនទាន់ត្រឹមត្រូវទេ");
  for (const t of ["Add coffee", "Pour water", "Enjoy"]) await block(page, "output", { expression: `"${t}"` });
  await page.getByRole("button", { name: "ដាក់ស្នាដៃ", exact: true }).click(); await expect(page.getByTestId("result")).toContainText("ជាប់បេសកកម្ម");
  await page.goto("/workspace"); await block(page, "process", { variable: "a", expression: "5" }); await block(page, "process", { variable: "a", expression: "a + 5" }); await block(page, "decision", { condition: "a >= 10" });
  const next = page.getByRole("button", { name: "ជំហានបន្ទាប់" }), popup = page.getByTestId("step-popup"); await next.click(); await next.click(); await next.click(); await expect(popup).toContainText("a ពីមុនគឺ 5។ ឥឡូវនេះគឺ 10។");
  await next.click(); await expect(popup).toContainText("តើ a >= 10 មែនទេ?"); await expect(popup).toContainText("ចម្លើយគឺ TRUE");
});
test("teacher pages stay in English for a Khmer browser", async ({ browser }) => {
  const page = await (await browser.newContext({ locale: "km-KH" })).newPage(); await page.goto("/login"); await page.fill("[name=email]", "teacher@codeflow.test"); await page.fill("[name=password]", "wrong-password"); const go = page.getByRole("main").getByRole("button", { name: "ចូលគណនី" });
  await go.click(); await expect(page.getByRole("main").getByRole("alert")).toContainText("មិនត្រឹមត្រូវ"); await page.fill("[name=password]", "codeflow-demo"); await go.click(); await page.waitForURL(/\/teacher$/);
  for (const p of ["/teacher/classes", "/teacher/missions", "/teacher/workspace"]) { await page.goto(p); expect(await page.getByRole("main").innerText(), p).not.toMatch(/[\u1780-\u17ff]/); }
});
