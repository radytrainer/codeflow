import { CourseForm } from "@/components/teacher/forms";
import { Badge, PageHeader } from "@/components/ui";
import { ActionButton } from "@/components/ui/action";
import { DataTable } from "@/components/ui/table";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
export const metadata = { title: "Courses" };
export default async function Courses() {
  await requirePage("ADMIN");
  const rows = await db.course.findMany({ orderBy: [{ isDefault: "desc" }, { title: "asc" }], include: { _count: { select: { levels: true, classes: true } } } });
  return <><PageHeader title="Courses" description="Every student sees the main course. Other courses open for the classes that use them." actions={<CourseForm />} /><DataTable empty="No courses" head={["Course", "Levels", "Classes", "Status", ""]} right={[1, 2]} rows={rows.map((c) => ({ key: c.id, cells: [<span key="t"><span className="font-medium">{c.title}</span>{c.isDefault && <Badge className="ml-2">Main course</Badge>}<span className="block max-w-lg text-muted-foreground">{c.description}</span></span>, c._count.levels, c._count.classes, <Badge key="s" tone={c.published ? "good" : "neutral"}>{c.published ? "Published" : "Draft"}</Badge>, <span key="a" className="flex justify-end gap-2"><CourseForm id={c.id} initial={c} />{!c.isDefault && !c._count.levels && <ActionButton size="sm" variant="danger" path={`/api/admin/courses/${c.id}`} method="DELETE" done="Course deleted." confirm={{ title: `Delete ${c.title}?`, description: "This empty course is removed permanently.", action: "Delete course" }}>Delete</ActionButton>}</span>] }))} /></>;
}
