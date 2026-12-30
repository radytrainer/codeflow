import { notFound, redirect } from "next/navigation";
import { GuestMissionPage } from "@/components/guest/guest-pages";
import { getGuestMission } from "@/features/guest/service";
import { AppError } from "@/lib/server/errors";
import { getUser } from "@/lib/server/session";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Mission");
export default async function Mission({ params }: { params: Promise<{ id: string }> }) {
  const tr = await getTr();
  const { id } = await params;
  if ((await getUser())?.role === "STUDENT") redirect(`/student/missions/${id}`);
  const r = await getGuestMission(id).catch((e) => { if (e instanceof AppError) return e; throw e; });
  if (r instanceof AppError) { if (r.status === 401) redirect("/login"); notFound(); }
  const i = r.level.missions.findIndex((m) => m.id === id), after = r.level.missions[i + 1];
  return <div className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6"><GuestMissionPage level={r.level} mission={r.mission} next={after ? { href: `/missions/${after.id}`, label: tr("Next mission") } : { href: "/missions", label: tr("Back to the map") }} /></div>;
}
