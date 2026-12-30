import { ArrowRight, BookOpen, Lock, Workflow } from "lucide-react";
import { RoadPiece } from "@/components/dashboard/road";
import { worldColor } from "@/components/dashboard/world-scene";
import { PlayBand, PublicHero } from "@/components/layout/public-parts";
import { Empty } from "@/components/ui";
import Link from "@/components/ui/link";
import { getGuestLevels } from "@/features/guest/service";
import { db } from "@/lib/database/client";
import { getContentTr, getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Learning paths");
export const dynamic = "force-dynamic";
export default async function Paths() {
  const tr = await getTr(), c1 = await getContentTr();
  const [c, levels] = await Promise.all([db.course.findFirst({ where: { isDefault: true, published: true }, select: { title: true, description: true } }), getGuestLevels()]);
  const count = (k: "lessons" | "missions") => levels.reduce((n, l) => n + l[k].length, 0);
  return <><PublicHero position={2} title={c ? c1(c.title) : tr("Learning paths")}><p>{c && c1(c.description)}</p>{levels.length > 0 && <p className="mt-3 text-base font-medium">{tr("{n} lessons and {n2} missions on one road.", { n: count("lessons"), n2: count("missions") })}</p>}</PublicHero>
    <div className="mx-auto max-w-6xl px-5 py-14">{!levels.length ? <Empty title={tr("No levels have been published yet")} /> : <ol className="overflow-hidden rounded-2xl border">{levels.map((l, i) => <li key={l.id} data-level={l.position} style={worldColor(l.position)} className="map-world grid grid-cols-[6.5rem_1fr] sm:grid-cols-[13rem_1fr] lg:grid-cols-[20rem_1fr]">
      <RoadPiece position={l.position} index={i} last={i === levels.length - 1} icon={i ? Lock : BookOpen} state={i ? "open" : "done"} reached={false} onward={false} />
      <div className="min-w-0 py-3 pr-3 sm:py-4 sm:pr-4"><div className="map-stop h-full rounded-xl bg-card p-4 sm:p-6">
        <h2 className="text-xl font-semibold sm:text-2xl"><span className="text-(--ink)">{l.position}.</span> {l.title}</h2><p className="mt-1.5 max-w-[68ch] text-muted-foreground">{l.introduction}</p>
        {l.topics.length > 0 && <ul aria-label={tr("Topics")} className="mt-3 flex flex-wrap gap-1.5">{l.topics.map((t) => <li key={t} className="rounded-md bg-[color-mix(in_oklab,var(--w)_12%,var(--card))] px-2 py-1 text-xs font-medium text-(--ink)">{t}</li>)}</ul>}
        <p className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground"><span className="flex items-center gap-1.5"><BookOpen aria-hidden className="size-4" />{l.lessons.length} {l.lessons.length === 1 ? tr("lesson") : tr("lessons")}</span><span className="flex items-center gap-1.5"><Workflow aria-hidden className="size-4" />{l.missions.length} {l.missions.length === 1 ? tr("mission") : tr("missions")}</span>{i > 0 && <span className="flex items-center gap-1.5"><Lock aria-hidden className="size-4" />{tr("Needs a free account")}</span>}</p>
        {i === 0 && <Link href="/missions" className="play mt-4">{tr("Play this level now")}<ArrowRight aria-hidden className="size-5 shrink-0" /></Link>}
      </div></div></li>)}</ol>}</div>
    <PlayBand title={tr("Your road starts at level 1")}>{tr("Play it now. Your progress can move to an account later.")}</PlayBand></>;
}
