import { z } from "zod";
import { db } from "@/lib/database/client";
import { route } from "@/lib/server/api";
import { AppError } from "@/lib/server/errors";
import { rateLimit } from "@/lib/server/rate-limit";
export const POST = route(["STUDENT"], z.object({ code: z.string().trim().min(4).max(12) }), async ({ user, body }) => {
  rateLimit(`join:${user.id}`, 10, 10 * 60_000);
  const c = await db.class.findUnique({ where: { joinCode: body.code.toUpperCase() } });
  if (!c) throw new AppError(404, "No class uses this code. Check it with your teacher.");
  await db.classStudent.upsert({ where: { classId_studentId: { classId: c.id, studentId: user.id } }, create: { classId: c.id, studentId: user.id }, update: {} });
  return { name: c.name };
});
