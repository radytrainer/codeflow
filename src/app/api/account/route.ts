import { z } from "zod";
import { changePassword } from "@/features/authentication/service";
import { passwordSchema } from "@/lib/validation/auth";
import { db } from "@/lib/database/client";
import { route } from "@/lib/server/api";
import { rateLimit } from "@/lib/server/rate-limit";
import { createSession } from "@/lib/server/session";
const schema = z.object({
  name: z.string().trim().min(2).max(80).optional(), bio: z.string().trim().max(500).optional(), department: z.string().trim().max(100).optional(),
  preferredLanguage: z.enum(["PYTHON", "JAVASCRIPT"]).optional(), showOnLeaderboard: z.boolean().optional(),
});
export const PATCH = route(["STUDENT", "TEACHER", "ADMIN"], schema, async ({ user, body: { name, bio, department, preferredLanguage, showOnLeaderboard } }) => {
  if (name) await db.user.update({ where: { id: user.id }, data: { name } });
  if (user.role === "STUDENT") { const d = { bio, preferredLanguage, showOnLeaderboard }; await db.studentProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...d }, update: d }); }
  if (user.role === "TEACHER") { const d = { bio, department }; await db.teacherProfile.upsert({ where: { userId: user.id }, create: { userId: user.id, ...d }, update: d }); }
});
export const PUT = route(["STUDENT", "TEACHER", "ADMIN"], z.object({ current: z.string().max(200), password: passwordSchema }), async ({ user, body }) => {
  rateLimit(`password:${user.id}`, 10, 10 * 60_000);
  await createSession(await changePassword(user.id, body.current, body.password));
});
