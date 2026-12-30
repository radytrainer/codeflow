import { defineConfig, devices } from "@playwright/test";
const url = "http://localhost:3100";
// Two browsers at a time: three kept a 4-core laptop at 100% and made pages miss their time limits.
/** Tests run against the production build on their own database. Build first: npm run test:e2e does that. */
export default defineConfig({
  testDir: "tests/e2e", timeout: 90_000, workers: 2, fullyParallel: true, reporter: [["list"]], expect: { timeout: 15_000 },
  use: { ...devices["Desktop Chrome"], channel: process.env.PLAYWRIGHT_CHANNEL ?? "chrome", baseURL: url, actionTimeout: 15_000, viewport: { width: 1440, height: 900 }, trace: "retain-on-failure" },
  webServer: { command: "node scripts/e2e-server.mjs", url: `${url}/api/health`, timeout: 90_000, reuseExistingServer: false },
});
