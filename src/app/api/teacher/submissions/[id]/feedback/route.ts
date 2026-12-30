import { z } from "zod";
import { classScope, requireStudent } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { route, STAFF } from "@/lib/server/api";
export const POST = route(STAFF, z.object({ message: z.string().trim().min(2).max(3000), needsRevision: z.boolean() }), async ({ user, params, body }) => {
  const s = await db.studentSubmission.findUniqueOrThrow({ where: { id: params.id } });
  await requireStudent(user, s.userId);
  await db.$transaction([
    db.feedback.create({ data: { ...body, submissionId: s.id, teacherId: user.id, version: s.attempts } }),
    ...(body.needsRevision ? [
      db.studentSubmission.update({ where: { id: s.id }, data: { status: "NEEDS_REVISION" } }),
      db.assignmentSubmission.updateMany({ where: { submissionId: s.id, assignment: { class: classScope(user) } }, data: { status: "NEEDS_REVISION" } }),
    ] : []),
  ]);
});
