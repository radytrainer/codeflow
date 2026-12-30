import { ArrowRight } from "lucide-react";
import type { CSSProperties } from "react";
import { ModeArt, MODES } from "@/components/dashboard/mode-art";
import { PageHeader } from "@/components/ui";
import Link from "@/components/ui/link";
import { getLearningPath } from "@/features/learning/service";
import { requirePage } from "@/lib/server/session";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Learning modes");
export default async function Modes() {
  const tr = await getTr();
  const u = await requirePage("STUDENT"), all = (await getLearningPath(u.id)).flatMap((c) => c.levels).flatMap((l) => l.missions);
  return <div><PageHeader title={tr("Learning modes")} description={tr("Choose how you want to play today.")} />
    <div className="grid gap-5 lg:grid-cols-2">{MODES.map(({ mode, color, title, text }) => {
      const mine = all.filter((m) => m.mode === mode), open = mine.filter((m) => m.open), done = mine.filter((m) => m.done).length, next = open.find((m) => !m.done), percent = mine.length ? Math.round((done / mine.length) * 100) : 0;
      return <section key={mode} data-mode={mode} style={{ "--w": color } as CSSProperties} className="map-stop flex flex-col overflow-hidden rounded-2xl border-2 bg-card transition-colors hover:border-(--w)">
        <div className="map-world px-4 py-5"><ModeArt mode={mode} /></div>
        <div className="flex flex-1 flex-col p-5 sm:p-6">
          <h2 className="text-2xl font-semibold">{tr(title)}</h2><p className="mt-1 max-w-[60ch] text-muted-foreground">{tr(text)}</p>
          <div className="mt-auto pt-5"><p className="flex justify-between gap-3 text-sm"><span className="font-medium">{tr("{done} of {n} passed", { done, n: mine.length })}</span><span className="text-muted-foreground">{tr("{n} open now", { n: open.length })}</span></p>
            <div role="progressbar" aria-label={tr("{title} progress", { title: tr(title) })} aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} className="mt-2 h-2.5 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-(--w)" style={{ width: `${percent}%` }} /></div>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3">{next ? <Link href={`/student/missions/${next.id}`} className="play"><span>{tr("Play: {title}", { title: next.title })}</span><ArrowRight aria-hidden className="size-5 shrink-0" /></Link> : <p className="flex min-h-12 items-center font-medium">{open.length ? tr("All open missions passed") : tr("Opens in a later level")}</p>}
              <Link href={`/student/missions?mode=${mode}`} className="py-2 text-sm font-medium text-primary hover:underline">{tr("See all")}<span className="sr-only">{" "}{tr("missions: {title}", { title: tr(title) })}</span></Link></div></div>
        </div></section>; })}</div></div>;
}
