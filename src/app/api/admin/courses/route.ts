import { courseSchema } from "@/lib/validation/teacher";
import { db } from "@/lib/database/client";
import { route } from "@/lib/server/api";
export const POST = route(["ADMIN"], courseSchema, ({ body }) =>
  db.course.create({ data: { ...body, slug: `${body.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 60)}-${Date.now().toString(36)}` }, select: { id: true } }));
