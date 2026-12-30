import { z } from "zod";
import { db } from "@/lib/database/client";
import { route } from "@/lib/server/api";
import { AppError } from "@/lib/server/errors";
export const PATCH = route(["ADMIN"], z.object({ role: z.enum(["STUDENT", "TEACHER", "ADMIN"]).optional(), disabled: z.boolean().optional() }), async ({ user, params, body }) => {
  if (user.id === params.id) throw new AppError(400, "You cannot change your own role or access.");
  if (body.role && body.role !== "TEACHER" && (await db.class.count({ where: { teacherId: params.id } })) && body.role === "STUDENT") throw new AppError(409, "This person still teaches classes. Delete or move those classes first.");
  await db.user.update({ where: { id: params.id }, data: { ...body, ...(body.disabled ? { sessionVersion: { increment: 1 } } : {}) } });
  if (body.role === "TEACHER") await db.teacherProfile.upsert({ where: { userId: params.id }, create: { userId: params.id }, update: {} });
  if (body.role === "STUDENT") await db.studentProfile.upsert({ where: { userId: params.id }, create: { userId: params.id }, update: {} });
});
