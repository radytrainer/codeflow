import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { LessonEditor } from "@/components/teacher/lesson-editor";
import { Empty, PageHeader } from "@/components/ui";
import { emptyLesson, levelOptions, lessonDraft } from "@/features/missions/editor";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Edit lesson" };
export default async function Edit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ level?: string }> }) {
  await teacherPage();
  const { id } = await params, levels = await levelOptions(), fresh = id === "new";
  if (!levels.length) return <Empty title="Create a level first" />;
  const wanted = (await searchParams).level, initial = fresh ? emptyLesson(levels.find((l) => l.id === wanted)?.id ?? levels[0].id) : await lessonDraft(id);
  if (!initial) notFound();
  return <><Link href="/teacher/lessons" className="text-sm font-medium text-primary hover:underline">Lessons</Link><PageHeader title={fresh ? "Create lesson" : "Edit lesson"} /><LessonEditor key={id} id={fresh ? null : id} initial={initial} levels={levels} /></>;
}
