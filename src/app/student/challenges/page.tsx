import { ArrowRight, Crown, Flame, Lock } from "lucide-react";
import { WorldScene } from "@/components/dashboard/world-scene";
import { DIFFICULTY, MODE_NAMES } from "@/components/mission/labels";
import { Stars, Token } from "@/components/mission/mission-map";
import { Empty, PageHeader } from "@/components/ui";
import Link from "@/components/ui/link";
import { XP } from "@/features/gamification/rules";
import { getLearningPath } from "@/features/learning/service";
import { requirePage } from "@/lib/server/session";
import { cn } from "@/lib/utilities/cn";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Challenges");
const HEAT: Record<string, number> = { EASY: 1, MEDIUM: 2, HARD: 3 };

export default async function Challenges() {
  const tr = await getTr();
  const u = await requirePage("STUDENT"), levels = (await getLearningPath(u.id)).flatMap((c) => c.levels);
  const all = levels.flatMap((l) => l.missions.filter((m) => m.kind === "CHALLENGE").map((m) => ({ ...m, level: l }))), won = all.filter((m) => m.done).length, next = all.find((m) => m.open && !m.done);
  return (
    <div>
      <PageHeader title={tr("Challenges")} description={tr("Harder problems that combine several ideas. Win a crown and at least {xp} XP for each one.", { xp: XP.CHALLENGE })} />
      {!all.length ? <Empty title={tr("No challenges are published yet")} /> : <>
        <section aria-label={tr("Your crowns")} className="mb-6 flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-[#0d2a20] p-5 text-white sm:p-6">
          <div className="min-w-0"><p className="font-display text-3xl font-semibold">{tr("{won} of {n} crowns", { won, n: all.length })}</p>
            <p aria-hidden className="mt-3 flex flex-wrap gap-1.5">{all.map((m) => <Crown key={m.id} className={cn("size-6", m.done ? "fill-[#ffc83d] text-[#ffc83d]" : "text-white/35")} />)}</p></div>
          {next ? <Link href={`/student/missions/${next.id}`} className="play"><span><span className="block text-sm font-normal">{tr("Next challenge")}</span><span className="block font-display text-lg leading-tight">{next.title}</span></span><ArrowRight aria-hidden className="size-6" /></Link>
            : <p className="max-w-xs text-sm text-white/80">{won === all.length ? tr("You won every crown.") : tr("Keep playing missions to open the next challenge.")}</p>}
        </section>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">{all.map((m) => {
          const state = !m.open ? "locked" : m.done ? "done" : "open";
          const card = <>
            <WorldScene position={m.level.position} locked={!m.open} props={[[16, 34], [84, 30]]} className="h-36 shrink-0">
              <span className="absolute left-3 top-3 rounded-lg bg-card px-2 py-1 text-xs font-semibold">{tr("Level {position}", { position: m.level.position })}</span>
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"><Token shape="diamond" icon={m.open ? Crown : Lock} state={state} /></span>
            </WorldScene>
            <span className="flex flex-1 flex-col gap-3 bg-card p-4">
              <span><span className="block font-display text-lg font-semibold leading-tight">{m.title}</span><span className="text-sm text-muted-foreground">{m.level.title}, {tr(MODE_NAMES[m.mode])}</span></span>
              <span className="mt-auto flex items-center justify-between gap-3 text-sm">
                <span className="flex items-center gap-1.5"><span aria-hidden className="flex">{[1, 2, 3].map((i) => <Flame key={i} className={cn("size-4", i <= (HEAT[m.difficulty] ?? 1) ? "fill-(--node-decision) text-(--node-decision)" : "text-muted-foreground/50")} />)}</span>{tr(DIFFICULTY[m.difficulty])}</span>
                {m.done ? <Stars n={m.stars} /> : m.status === "NEEDS_REVISION" ? <span className="font-medium text-warn">{tr("Needs revision")}</span> : m.open ? <span className="rounded-lg bg-[#ffc83d] px-2 py-1 font-semibold text-[#2b1d00]">{tr("+{xp} XP", { xp: XP.CHALLENGE })}</span> : <span className="text-muted-foreground">{tr("Locked")}</span>}
              </span>
              {m.assigned && !m.done && <span className="text-sm font-semibold text-primary">{tr("Assigned to you")}</span>}
            </span></>;
          const cls = "flex h-full flex-col overflow-hidden rounded-2xl border-2";
          return <li key={m.id} data-challenge={state} className="map-stop">{m.open ? <Link href={`/student/missions/${m.id}`} className={`${cls} group lift`}>{card}</Link> : <div className={cls}>{card}</div>}</li>;
        })}</ul></>}
    </div>
  );
}
