import { levelSchema } from "@/lib/validation/teacher";
import { db } from "@/lib/database/client";
import { route, STAFF } from "@/lib/server/api";
export const POST = route(STAFF, levelSchema, async ({ body }) => {
  const last = await db.learningLevel.aggregate({ where: { courseId: body.courseId }, _max: { position: true } });
  return db.learningLevel.create({ data: { ...body, position: (last._max.position ?? 0) + 1 }, select: { id: true } });
});
