import { z } from "zod";
import { lessonInput, saveLesson } from "@/features/missions/service";
import { db } from "@/lib/database/client";
import { route, STAFF } from "@/lib/server/api";
import { AppError, notFound } from "@/lib/server/errors";
export const PUT = route(STAFF, lessonInput, ({ user, params, body }) => saveLesson(user.id, params.id, body));
export const PATCH = route(STAFF, z.object({ published: z.boolean() }), ({ params, body }) => db.lesson.update({ where: { id: params.id }, data: body, select: { id: true } }));
export const DELETE = route(STAFF, null, async ({ user, params }) => {
  const x = await db.lesson.findUnique({ where: { id: params.id }, include: { _count: { select: { progress: true } } } });
  if (!x) throw notFound();
  if (user.role !== "ADMIN" && x.authorId !== user.id) throw new AppError(403, "Only the author or an administrator can delete this. You can unpublish it instead.");
  if (x._count.progress) throw new AppError(409, "Students have already worked on this. Unpublish it to keep their results.");
  await db.lesson.delete({ where: { id: params.id } });
});
