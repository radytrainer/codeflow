// Starts the standalone production build on port 3100 with a separate, seeded database.
import { execSync, spawn } from "node:child_process";
import { cpSync } from "node:fs";
const url = process.env.E2E_DATABASE_URL ?? "postgresql://codeflow:codeflow@localhost:5455/codeflow_e2e";
if (!/e2e/.test(new URL(url).pathname)) throw new Error("End-to-end tests only run on a database with 'e2e' in its name.");
const env = { ...process.env, DATABASE_URL: url, SESSION_SECRET: "end-to-end-secret-with-more-than-32-characters", AUTH_PROVIDER: "local", SEED_DEMO: "true", APP_URL: "http://localhost:3100", AI_API_KEY: "", ADMIN_EMAIL: "" };
execSync("npx prisma migrate deploy && npx tsx prisma/seed.ts", { env, stdio: "inherit" });
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
cpSync("public", ".next/standalone/public", { recursive: true });
const app = spawn(process.execPath, ["server.js"], { cwd: ".next/standalone", env: { ...env, NODE_ENV: "production", PORT: "3100", HOSTNAME: "localhost" }, stdio: "inherit" });
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => app.kill());
app.on("exit", (code) => process.exit(code ?? 0));
