import { courseSchema } from "@/lib/validation/teacher";
import { db } from "@/lib/database/client";
import { route } from "@/lib/server/api";
import { AppError } from "@/lib/server/errors";
export const PATCH = route(["ADMIN"], courseSchema.partial(), ({ params, body }) => db.course.update({ where: { id: params.id }, data: body, select: { id: true } }));
export const DELETE = route(["ADMIN"], null, async ({ params }) => {
  const c = await db.course.findUniqueOrThrow({ where: { id: params.id }, include: { _count: { select: { levels: true } } } });
  if (c.isDefault || c._count.levels) throw new AppError(409, "Only empty courses that are not the default can be deleted. Unpublish it instead.");
  await db.course.delete({ where: { id: params.id } });
});
