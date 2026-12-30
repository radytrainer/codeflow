import "server-only";
export const authProvider = (): "local" | "firebase" => (process.env.AUTH_PROVIDER === "firebase" ? "firebase" : "local");
export function sessionSecret() {
  const s = process.env.SESSION_SECRET ?? "";
  if (s.length < 32) throw new Error("SESSION_SECRET must contain at least 32 characters. Run `npm run setup`.");
  return new TextEncoder().encode(s);
}
export const appUrl = () => (process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
/** Public web configuration. A Firebase web API key identifies the project and is not a secret. */
export const firebaseWebConfig = () => authProvider() === "firebase" ? {
  apiKey: process.env.FIREBASE_API_KEY ?? "", authDomain: process.env.FIREBASE_AUTH_DOMAIN ?? "",
  projectId: process.env.FIREBASE_PROJECT_ID ?? "", appId: process.env.FIREBASE_APP_ID ?? "",
} : null;
