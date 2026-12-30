import { z } from "zod";
import { requireClass } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { route, STAFF } from "@/lib/server/api";
import { AppError } from "@/lib/server/errors";
export const POST = route(STAFF, z.object({ email: z.email().max(200) }), async ({ user, params, body }) => {
  await requireClass(user, params.id);
  const s = await db.user.findUnique({ where: { email: body.email.toLowerCase() } });
  if (s?.role !== "STUDENT") throw new AppError(404, "No student uses this email. Ask the student to register, or share the class code.");
  await db.classStudent.upsert({ where: { classId_studentId: { classId: params.id, studentId: s.id } }, create: { classId: params.id, studentId: s.id }, update: {} });
  return { name: s.name };
});
export const DELETE = route(STAFF, z.object({ studentId: z.string() }), async ({ user, params, body }) => {
  await requireClass(user, params.id);
  await db.classStudent.delete({ where: { classId_studentId: { classId: params.id, studentId: body.studentId } } });
});
