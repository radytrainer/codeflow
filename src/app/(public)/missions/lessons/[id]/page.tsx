import { notFound, redirect } from "next/navigation";
import { GuestLessonPage } from "@/components/guest/guest-pages";
import type { LessonPart } from "@/components/lesson/lesson-player";
import { getGuestLesson } from "@/features/guest/service";
import { AppError } from "@/lib/server/errors";
import { getUser } from "@/lib/server/session";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Lesson");
export default async function Lesson({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getTr();
  const { id } = await params;
  if ((await getUser())?.role === "STUDENT") redirect(`/student/lessons/${id}`);
  const r = await getGuestLesson(id).catch((e) => { if (e instanceof AppError) return e; throw e; });
  if (r instanceof AppError) { if (r.status === 401) redirect("/login"); notFound(); }
  const { level, lesson } = r, after = level.lessons[level.lessons.findIndex((x) => x.id === id) + 1];
  return <article className="mx-auto max-w-5xl px-4 py-6 sm:px-6"><GuestLessonPage id={id} title={lesson.title} summary={lesson.summary} minutes={lesson.minutes} level={level} content={lesson.content as LessonPart[]} next={after ? { href: `/missions/lessons/${after.id}`, label: tr("Next lesson") } : { href: "/missions", label: tr("Go to the missions") }} /></article>;
}
