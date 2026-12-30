import type { Prisma } from "@prisma/client";
import { projectSchema } from "@/lib/validation/project";
import { db } from "@/lib/database/client";
import { route } from "@/lib/server/api";
import { AppError } from "@/lib/server/errors";
export const GET = route(["STUDENT", "TEACHER", "ADMIN"], null, ({ user }) => db.project.findMany({ where: { userId: user.id }, orderBy: { updatedAt: "desc" }, select: { id: true, name: true, language: true, updatedAt: true } }));
export const POST = route(["STUDENT", "TEACHER", "ADMIN"], projectSchema, async ({ user, body }) => {
  if ((await db.project.count({ where: { userId: user.id } })) >= 200) throw new AppError(400, "You can keep 200 projects. Delete one first.");
  return db.project.create({ data: { ...body, flowchart: (body.flowchart ?? undefined) as Prisma.InputJsonValue | undefined, userId: user.id }, select: { id: true, name: true } });
});
