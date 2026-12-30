export const TEST_DB = process.env.TEST_DATABASE_URL ?? "postgresql://codeflow:codeflow@localhost:5455/codeflow_test";
if (!/test/.test(new URL(TEST_DB).pathname)) throw new Error("Integration tests only run on a database with 'test' in its name.");
export const testEnv = { DATABASE_URL: TEST_DB, SESSION_SECRET: "integration-test-secret-with-more-than-32-chars", AUTH_PROVIDER: "local", SEED_DEMO: "true", AI_API_KEY: "", APP_URL: "http://localhost:3000", ADMIN_EMAIL: "" };
