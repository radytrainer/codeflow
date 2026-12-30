import { z } from "zod";
import { requireClass } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { route, STAFF } from "@/lib/server/api";
import type { SessionUser } from "@/lib/server/session";
const own = async (u: SessionUser, id: string) => requireClass(u, (await db.assignment.findUniqueOrThrow({ where: { id } })).classId);
export const PATCH = route(STAFF, z.object({ published: z.boolean().optional(), dueAt: z.coerce.date().nullable().optional() }), async ({ user, params, body }) => {
  await own(user, params.id);
  return db.assignment.update({ where: { id: params.id }, data: body, select: { id: true } });
});
export const DELETE = route(STAFF, null, async ({ user, params }) => { await own(user, params.id); await db.assignment.delete({ where: { id: params.id } }); });
