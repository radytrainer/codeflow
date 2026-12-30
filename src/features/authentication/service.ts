import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import type { Prisma, User } from "@prisma/client";
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";
import { db } from "@/lib/database/client";
import { appUrl, authProvider } from "@/lib/server/env";
import { AppError } from "@/lib/server/errors";
import { getSettings } from "@/lib/server/settings";

const derive = (p: string, salt: Buffer) => new Promise<Buffer>((ok, no) => scrypt(p, salt, 64, (e, k) => (e ? no(e) : ok(k))));
export async function hashPassword(p: string) { const salt = randomBytes(16); return `scrypt$${salt.toString("base64")}$${(await derive(p, salt)).toString("base64")}`; }
export async function verifyPassword(p: string, stored: string | null) {
  // A dummy hash keeps the timing the same for unknown accounts.
  const [, salt, key] = (stored ?? `scrypt$${Buffer.alloc(16).toString("base64")}$${Buffer.alloc(64).toString("base64")}`).split("$");
  const ok = timingSafeEqual(await derive(p, Buffer.from(salt, "base64")), Buffer.from(key, "base64"));
  return ok && !!stored;
}
const requireLocal = () => { if (authProvider() !== "local") throw new AppError(400, "Passwords are managed by Firebase."); };
const normal = (email: string) => email.trim().toLowerCase();

export async function registerLocal(input: { name: string; email: string; password: string }): Promise<User> {
  requireLocal();
  if (!(await getSettings()).registrationOpen) throw new AppError(403, "Registration is closed. Ask your teacher for an account.");
  const email = normal(input.email);
  if (await db.user.findUnique({ where: { email } })) throw new AppError(409, "An account with this email already exists.");
  // Everyone registers as a student. An administrator grants other roles.
  return db.user.create({ data: { email, name: input.name.trim(), passwordHash: await hashPassword(input.password), studentProfile: { create: {} } } });
}
export async function loginLocal(emailInput: string, password: string): Promise<User> {
  requireLocal();
  const u = await db.user.findUnique({ where: { email: normal(emailInput) } });
  if (!(await verifyPassword(password, u?.passwordHash ?? null)) || !u) throw new AppError(401, "The email or password is not correct.");
  if (u.disabled) throw new AppError(403, "This account is disabled. Contact your administrator.");
  return u;
}
const sha = (s: string) => createHash("sha256").update(s).digest("hex");
/** Returns the link so the caller can deliver it. It must never be sent to the browser. */
export async function createResetLink(email: string): Promise<string | null> {
  requireLocal();
  const u = await db.user.findUnique({ where: { email: normal(email) } });
  if (!u || u.disabled) return null;
  const token = randomBytes(32).toString("base64url");
  await db.user.update({ where: { id: u.id }, data: { resetTokenHash: sha(token), resetExpires: new Date(Date.now() + 3600_000) } });
  return `${appUrl()}/reset-password?token=${token}`;
}
export async function resetPassword(token: string, password: string) {
  requireLocal();
  const passwordHash = await hashPassword(password);
  const r = await db.user.updateMany({
    where: { resetTokenHash: sha(token), resetExpires: { gt: new Date() } },
    data: { passwordHash, resetTokenHash: null, resetExpires: null, sessionVersion: { increment: 1 } },
  });
  if (!r.count) throw new AppError(400, "This reset link is not valid or has expired. Request a new one.");
}
export async function changePassword(userId: string, current: string, next: string) {
  requireLocal();
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await verifyPassword(current, u.passwordHash))) throw new AppError(400, "The current password is not correct.");
  return db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(next), sessionVersion: { increment: 1 } } });
}

let googleKeys: JWTVerifyGetKey | undefined;
export async function verifyFirebaseToken(idToken: string, projectId: string, keys: JWTVerifyGetKey = (googleKeys ??= createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")))) {
  const { payload } = await jwtVerify(idToken, keys, { algorithms: ["RS256"], audience: projectId, issuer: `https://securetoken.google.com/${projectId}` });
  if (!payload.sub || typeof payload.email !== "string") throw new Error("Token has no subject or email");
  return { uid: payload.sub, email: normal(payload.email), verified: payload.email_verified === true, name: typeof payload.name === "string" ? payload.name : "" };
}
/** Connects a Firebase identity to its PostgreSQL user. */
export async function loginFirebase(idToken: string, name?: string): Promise<User> {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (authProvider() !== "firebase" || !projectId) throw new AppError(400, "Firebase Authentication is not configured.");
  let t: Awaited<ReturnType<typeof verifyFirebaseToken>>;
  try { t = await verifyFirebaseToken(idToken, projectId); } catch { throw new AppError(401, "Your sign-in could not be verified. Please try again."); }
  const isAdmin = t.verified && !!process.env.ADMIN_EMAIL && normal(process.env.ADMIN_EMAIL) === t.email;
  let u = await db.user.findUnique({ where: { firebaseUid: t.uid } });
  if (!u) {
    const existing = await db.user.findUnique({ where: { email: t.email } });
    if (existing) {
      if (!t.verified || existing.firebaseUid) throw new AppError(409, "An account with this email already exists. Verify your email address in Firebase, then sign in again.");
      u = await db.user.update({ where: { id: existing.id }, data: { firebaseUid: t.uid } });
    } else {
      if (!isAdmin && !(await getSettings()).registrationOpen) throw new AppError(403, "Registration is closed. Ask your teacher for an account.");
      const data: Prisma.UserCreateInput = { email: t.email, firebaseUid: t.uid, name: (name || t.name || t.email.split("@")[0]).slice(0, 80), studentProfile: { create: {} } };
      u = await db.user.create({ data });
    }
  }
  if (isAdmin && u.role !== "ADMIN") u = await db.user.update({ where: { id: u.id }, data: { role: "ADMIN" } });
  if (u.disabled) throw new AppError(403, "This account is disabled. Contact your administrator.");
  return u;
}
