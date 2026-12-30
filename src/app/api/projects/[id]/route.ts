import type { Prisma } from "@prisma/client";
import { projectSchema } from "@/lib/validation/project";
import { db } from "@/lib/database/client";
import { route } from "@/lib/server/api";
import { notFound } from "@/lib/server/errors";
const ALL = ["STUDENT", "TEACHER", "ADMIN"] as const;
export const GET = route([...ALL], null, async ({ user, params }) => {
  const p = await db.project.findFirst({ where: { id: params.id, userId: user.id } });
  if (!p) throw notFound("This project");
  return p;
});
export const PUT = route([...ALL], projectSchema, ({ user, params, body }) =>
  db.project.update({ where: { id: params.id, userId: user.id }, data: { ...body, flowchart: (body.flowchart ?? undefined) as Prisma.InputJsonValue | undefined }, select: { id: true, name: true } }));
export const DELETE = route([...ALL], null, async ({ user, params }) => { await db.project.delete({ where: { id: params.id, userId: user.id } }); });
