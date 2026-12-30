import { LevelRoad } from "@/components/dashboard/level-path";
import { Empty, PageHeader } from "@/components/ui";
import { getLearningPath } from "@/features/learning/service";
import { requirePage } from "@/lib/server/session";
import { getSettings } from "@/lib/server/settings";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Learning path");
export default async function Learn() {
  const tr = await getTr();
  const u = await requirePage("STUDENT"), [path, s] = await Promise.all([getLearningPath(u.id), getSettings()]);
  return <div><PageHeader title={tr("Learning path")} description={tr("Follow the road through every world. A level opens when you have completed {unlockThreshold}% of the previous one.", { unlockThreshold: s.unlockThreshold })} />{path.length ? <div className="space-y-10">{path.map((c) => <section key={c.id}><h2 className="text-xl font-semibold">{c.title}</h2><p className="mb-4 text-sm text-muted-foreground">{c.description}</p>{c.levels.length ? <LevelRoad levels={c.levels} name={u.name} threshold={s.unlockThreshold} /> : <Empty title={tr("No levels yet")} />}</section>)}</div> : <Empty title={tr("No learning path is published yet")} />}</div>;
}
