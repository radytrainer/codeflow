// Creates .env with a random session secret on first use.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
if (existsSync(".env")) console.log(".env already exists, nothing changed.");
else {
  writeFileSync(".env", readFileSync(".env.example", "utf8").replace('SESSION_SECRET=""', `SESSION_SECRET="${randomBytes(48).toString("base64")}"`));
  console.log("Created .env");
}
