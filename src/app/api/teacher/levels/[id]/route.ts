import { levelSchema } from "@/lib/validation/teacher";
import { db } from "@/lib/database/client";
import { route, STAFF } from "@/lib/server/api";
import { AppError } from "@/lib/server/errors";
export const PATCH = route(STAFF, levelSchema.omit({ courseId: true }).partial(), ({ params, body }) => db.learningLevel.update({ where: { id: params.id }, data: body, select: { id: true } }));
export const DELETE = route(STAFF, null, async ({ params }) => {
  const l = await db.learningLevel.findUniqueOrThrow({ where: { id: params.id }, include: { _count: { select: { lessons: true, missions: true } } } });
  if (l._count.lessons + l._count.missions) throw new AppError(409, "Delete or move the lessons and missions of this level first, or unpublish it.");
  await db.learningLevel.delete({ where: { id: params.id } });
});
