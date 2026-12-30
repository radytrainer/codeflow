import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { MissionEditor } from "@/components/teacher/mission-editor";
import { Empty, PageHeader } from "@/components/ui";
import { emptyMission, levelOptions, missionDraft } from "@/features/missions/editor";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Edit mission" };
export default async function Edit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ level?: string }> }) {
  await teacherPage();
  const { id } = await params, levels = await levelOptions(), fresh = id === "new";
  if (!levels.length) return <Empty title="Create a level first" />;
  const wanted = (await searchParams).level, initial = fresh ? emptyMission(levels.find((l) => l.id === wanted)?.id ?? levels[0].id) : await missionDraft(id);
  if (!initial) notFound();
  return <><Link href="/teacher/missions" className="text-sm font-medium text-primary hover:underline">Missions</Link><PageHeader title={fresh ? "Create mission" : "Edit mission"} /><MissionEditor key={id} id={fresh ? null : id} initial={initial} levels={levels} /></>;
}
