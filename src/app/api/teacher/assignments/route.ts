import { requireClass } from "@/features/analytics/service";
import { assignmentSchema } from "@/lib/validation/teacher";
import { db } from "@/lib/database/client";
import { route, STAFF } from "@/lib/server/api";
import { AppError } from "@/lib/server/errors";
export const POST = route(STAFF, assignmentSchema, async ({ user, body }) => {
  await requireClass(user, body.classId);
  if (body.studentId && !(await db.classStudent.count({ where: { classId: body.classId, studentId: body.studentId } }))) throw new AppError(400, "This student is not in the class.");
  return db.assignment.create({ data: { ...body, teacherId: user.id }, select: { id: true } });
});
