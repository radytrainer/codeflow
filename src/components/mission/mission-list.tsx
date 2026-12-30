import { CheckCircle2, Circle, Lock } from "lucide-react";
import Link from "@/components/ui/link";
import type { PathLevel } from "@/features/learning/service";
import { Badge } from "@/components/ui";
import { DIFFICULTY, MODE_NAMES } from "./labels";
import { useTr } from "#tr";
export function MissionList({ missions }: { missions: PathLevel["missions"] }) {
  const tr = useTr();
  return <ul className="divide-y rounded-lg border bg-card">{missions.map((m) => {
    const locked = !m.open, row = <>{locked ? <Lock className="size-5 text-muted-foreground" /> : m.done ? <CheckCircle2 className="size-5 text-good" aria-label={tr("Passed")} /> : <Circle className="size-5 text-muted-foreground" aria-label={tr("Open")} />}<span className="min-w-40 flex-1 font-medium">{m.title}</span>{m.status === "NEEDS_REVISION" && <Badge tone="warn">{tr("Needs revision")}</Badge>}{m.assigned && !m.done && <Badge tone="good">{tr("Assigned")}</Badge>}{m.kind === "CHALLENGE" && <Badge tone="warn">{tr("Challenge")}</Badge>}<Badge>{tr(MODE_NAMES[m.mode])}</Badge><span className="w-16 text-right text-xs text-muted-foreground">{tr(DIFFICULTY[m.difficulty])}</span></>;
    const cls = "flex flex-wrap items-center gap-3 px-4 py-3 text-sm";
    return <li key={m.id}>{locked ? <div className={`${cls} opacity-65`}>{row}</div> : <Link href={`/student/missions/${m.id}`} className={`${cls} transition-colors hover:bg-muted`}>{row}</Link>}</li>;
  })}</ul>;
}
