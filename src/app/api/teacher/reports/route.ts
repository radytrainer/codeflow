import { classScope, csv, requireClass, studentRows, studentScope } from "@/features/analytics/service";
import { route, STAFF } from "@/lib/server/api";
export const GET = route(STAFF, null, async ({ user, req }) => {
  const classId = req.nextUrl.searchParams.get("class");
  if (classId) await requireClass(user, classId);
  const rows = await studentRows(classId ? { role: "STUDENT", enrollments: { some: { classId } } } : studentScope(user), classScope(user));
  const body = csv([
    ["Name", "Email", "Classes", "Progress %", "Lessons", "Missions", "Attempts", "Success rate %", "Hints used", "Minutes", "XP", "Last active", "Needs support"],
    ...rows.map((r) => [r.name, r.email, r.classes.join("; "), r.progress, r.lessons, r.missions, r.attempts, r.passRate, r.hints, r.minutes, r.xp, r.lastActive?.slice(0, 10) ?? "", r.support.join("; ")]),
  ]);
  return new Response(body, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="codeflow-report.csv"', "Cache-Control": "private, no-store" } });
});
