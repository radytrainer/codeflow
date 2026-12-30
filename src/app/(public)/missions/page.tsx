import { redirect } from "next/navigation";
import { GuestMap } from "@/components/guest/guest-pages";
import { Empty, PageHeader } from "@/components/ui";
import { getGuestLevels } from "@/features/guest/service";
import { getUser } from "@/lib/server/session";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Missions");
export default async function Missions() {
  const tr = await getTr();
  if ((await getUser())?.role === "STUDENT") redirect("/student/missions");
  const levels = await getGuestLevels();
  return <div className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6">{levels.length ? <GuestMap levels={levels} /> : <><PageHeader title={tr("Missions")} /><Empty title={tr("No missions are published yet")} /></>}</div>;
}
