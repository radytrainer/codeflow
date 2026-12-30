// Starts a private PostgreSQL for development in .pgdata (no Docker or system install needed).
import { existsSync } from "node:fs";
import EmbeddedPostgres from "embedded-postgres";
const port = Number(process.env.DEV_DB_PORT ?? 5455);
const pg = new EmbeddedPostgres({ databaseDir: "./.pgdata", user: "codeflow", password: "codeflow", port, persistent: true, initdbFlags: ["--encoding=UTF8", "--locale=C"], onLog: () => {} });
if (!existsSync(".pgdata/PG_VERSION")) await pg.initialise();
await pg.start();
for (const db of ["codeflow", "codeflow_test", "codeflow_e2e"]) try { await pg.createDatabase(db); } catch { /* already exists */ }
console.log(`PostgreSQL is ready on port ${port}. Press Ctrl+C to stop.`);
const stop = async () => { await pg.stop(); process.exit(0); };
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
setInterval(() => {}, 1 << 30);
