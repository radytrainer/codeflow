import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { MissionPlayer } from "@/components/mission/mission-player";
import { Notice } from "@/components/ui";
import { getLearningPath } from "@/features/learning/service";
import { getMissionFor } from "@/features/submissions/service";
import { db } from "@/lib/database/client";
import { AppError } from "@/lib/server/errors";
import { requirePage } from "@/lib/server/session";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Mission");
export default async function Mission({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getTr();
  const u = await requirePage("STUDENT"), { id } = await params;
  const m = await getMissionFor(u.id, id).catch((e) => { if (e instanceof AppError) return e; throw e; });
  if (m instanceof AppError) { if (m.status === 404) notFound(); return <Notice tone="warn">{tr(m.message)} <Link className="underline" href="/student/learn">{tr("Open the learning path")}</Link></Notice>; }
  const [path, p] = await Promise.all([getLearningPath(u.id), db.studentProfile.findUnique({ where: { userId: u.id } })]);
  const level = path.flatMap((c) => c.levels).find((l) => l.id === m.levelId), i = level?.missions.findIndex((x) => x.id === id) ?? -1, after = level?.unlocked ? level.missions[i + 1] : undefined;
  const place = { position: level?.position ?? 1, back: level ? { href: `/student/levels/${level.id}`, label: tr("Level {position}: {title}", { position: level.position, title: level.title }) } : { href: "/student/assignments", label: tr("Assignments") }, stops: (level?.missions ?? []).map((x) => ({ id: x.id, title: x.title, mode: x.mode, done: x.done, href: x.open ? `/student/missions/${x.id}` : null })) };
  return <MissionPlayer key={id} place={place} mission={m} preferred={p?.preferredLanguage === "JAVASCRIPT" ? "JAVASCRIPT" : "PYTHON"} next={after ? { href: `/student/missions/${after.id}`, label: tr("Next mission") } : { href: "/student/learn", label: tr("Back to the learning path") }} />;
}
