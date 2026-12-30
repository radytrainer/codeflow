import { expect, type Page } from "@playwright/test";
let n = 0;
export const DEMO = "codeflow-demo";
export async function register(page: Page, name = "Dara Student") {
  const email = `e2e-${Date.now().toString(36)}-${process.pid}-${n++}@codeflow.test`;
  await page.goto("/register");
  await page.fill("[name=name]", name); await page.fill("[name=email]", email); await page.fill("[name=password]", "a-good-password");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL("**/student");
  return email;
}
export async function login(page: Page, email: string, password = DEMO) {
  await page.goto("/login"); await page.fill("[name=email]", email); await page.fill("[name=password]", password);
  await page.getByRole("main").getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(/\/(student|teacher|admin)$/);
}
/** Inserts a block after the current selection and fills its properties. */
export async function block(page: Page, type: string, props: Record<string, string> = {}) {
  await page.locator(`[data-block=${type}]`).click();
  for (const [k, v] of Object.entries(props)) { const f = page.locator(`[data-prop=${k}]`); if ((await f.evaluate((e) => e.tagName)) === "SELECT") await f.selectOption(v); else await f.fill(v); }
}
export async function typeCode(page: Page, testId: string, code: string) {
  await page.getByTestId(testId).locator(".monaco-editor").first().click();
  await page.keyboard.press("Control+A"); await page.keyboard.press("Delete"); await page.keyboard.insertText(code);
}
export const code = (page: Page, lang: "python" | "javascript") => page.getByTestId(`code-${lang}`).getAttribute("data-code");
export async function answer(page: Page, value: string) { await page.locator("#program-input").fill(value); await page.getByRole("button", { name: "Enter", exact: true }).click(); }
export async function openMission(page: Page, title: string) { await page.goto("/student/missions"); await page.getByRole("link", { name: title }).first().click(); await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible(); }
