import "server-only";
import type { Role, User } from "@prisma/client";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/database/client";
import { keepEnglish } from "@/lib/i18n/server";
import { appUrl, sessionSecret } from "./env";

const COOKIE = "codeflow_session", DAYS = 7;
export type SessionUser = Pick<User, "id" | "email" | "name" | "role">;
export const homeFor = (role: Role) => (role === "ADMIN" ? "/admin" : role === "TEACHER" ? "/teacher" : "/student");

export async function createSession(user: Pick<User, "id" | "sessionVersion">) {
  const token = await new SignJWT({ v: user.sessionVersion }).setProtectedHeader({ alg: "HS256" }).setSubject(user.id).setIssuedAt().setExpirationTime(`${DAYS}d`).sign(sessionSecret());
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: appUrl().startsWith("https://"), path: "/", maxAge: DAYS * 86400 });
}
export async function destroySession() { (await cookies()).delete(COOKIE); }

/** The role is read from PostgreSQL on every request, so changes apply immediately. */
export const getUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  let id: string, version: unknown;
  try {
    const { payload } = await jwtVerify(token, sessionSecret(), { algorithms: ["HS256"] });
    id = payload.sub!; version = payload.v;
  } catch { return null; }
  const u = await db.user.findUnique({ where: { id }, select: { id: true, email: true, name: true, role: true, disabled: true, sessionVersion: true } });
  if (!u || u.disabled || u.sessionVersion !== version) return null;
  return { id: u.id, email: u.email, name: u.name, role: u.role };
});
/** Guards a page. Called by every protected page, not only by layouts. */
export async function requirePage(...roles: Role[]): Promise<SessionUser> {
  if (!roles.includes("STUDENT")) keepEnglish();
  const u = await getUser();
  if (!u) redirect("/login");
  if (!roles.includes(u.role)) redirect(homeFor(u.role));
  return u;
}
export const teacherPage = () => requirePage("TEACHER", "ADMIN");
