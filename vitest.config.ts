import path from "node:path";
import { defineConfig } from "vitest/config";
const alias = { "@": path.resolve(__dirname, "src"), "server-only": path.resolve(__dirname, "tests/empty.ts") };
export default defineConfig({
  test: {
    fileParallelism: false,
    projects: [
      { resolve: { alias }, test: { name: "unit", include: ["tests/unit/**/*.test.ts"], testTimeout: 30_000 } },
      { resolve: { alias }, test: { name: "integration", include: ["tests/integration/**/*.test.ts"], globalSetup: ["tests/integration/global.ts"], setupFiles: ["tests/integration/setup.ts"], testTimeout: 60_000, hookTimeout: 120_000 } },
    ],
  },
});
