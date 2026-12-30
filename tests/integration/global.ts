import { execSync } from "node:child_process";
import { testEnv } from "./config";
export default function setup() {
  const env = { ...process.env, ...testEnv, NODE_ENV: "development" as const };
  execSync("npx prisma migrate deploy", { env, stdio: "pipe" });
  execSync("npx tsx prisma/seed.ts", { env, stdio: "pipe" });
}
