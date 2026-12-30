import { requireClass } from "@/features/analytics/service";
import { classSchema } from "@/lib/validation/teacher";
import { db } from "@/lib/database/client";
import { route, STAFF } from "@/lib/server/api";
export const PATCH = route(STAFF, classSchema.partial(), async ({ user, params, body }) => {
  await requireClass(user, params.id);
  return db.class.update({ where: { id: params.id }, data: body, select: { id: true } });
});
export const DELETE = route(STAFF, null, async ({ user, params }) => {
  await requireClass(user, params.id);
  await db.class.delete({ where: { id: params.id } });
});
