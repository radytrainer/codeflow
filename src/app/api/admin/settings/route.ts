import { z } from "zod";
import { db } from "@/lib/database/client";
import { route } from "@/lib/server/api";
export const PUT = route(["ADMIN"], z.object({ unlockThreshold: z.number().int().min(0).max(100), registrationOpen: z.boolean(), aiTutorEnabled: z.boolean() }), async ({ body }) => {
  await db.$transaction(Object.entries(body).map(([key, value]) => db.systemSetting.upsert({ where: { key }, create: { key, value }, update: { value } })));
});
