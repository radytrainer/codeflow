import { notFound } from "next/navigation";
import { LessonHeader } from "@/components/lesson/lesson-header";
import { LessonPlayer, type LessonPart } from "@/components/lesson/lesson-player";
import { Notice } from "@/components/ui";
import { getLessonFor } from "@/features/learning/service";
import { AppError } from "@/lib/server/errors";
import { requirePage } from "@/lib/server/session";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Lesson");
export default async function Lesson({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getTr();
  const u = await requirePage("STUDENT"), { id } = await params;
  const l = await getLessonFor(u.id, id).catch((e) => { if (e instanceof AppError) return e; throw e; });
  if (l instanceof AppError) { if (l.status === 404) notFound(); return <Notice tone="warn">{tr(l.message)}</Notice>; }
  const i = l.level.lessons.findIndex((x) => x.id === id), after = l.level.lessons[i + 1], mission = l.level.missions.find((m) => !m.done);
  const next = after ? { href: `/student/lessons/${after.id}`, label: tr("Next lesson") } : mission ? { href: `/student/missions/${mission.id}`, label: tr("Start the missions") } : { href: `/student/levels/${l.level.id}`, label: tr("Back to the level") };
  const place = { position: l.level.position, back: { href: `/student/levels/${l.level.id}`, label: tr("Level {position}: {title}", { position: l.level.position, title: l.level.title }) }, stops: l.level.lessons.map((x) => ({ id: x.id, title: x.title, done: x.done, href: `/student/lessons/${x.id}` })) };
  return <article className="mx-auto max-w-5xl"><LessonHeader id={id} place={place} title={l.title} summary={l.summary} minutes={l.minutes} /><LessonPlayer key={id} id={id} position={l.level.position} content={l.content as LessonPart[]} done={l.done} next={next} /></article>;
}
