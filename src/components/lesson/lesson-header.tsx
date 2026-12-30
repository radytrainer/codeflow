import { BookOpen, Check, Clock } from "lucide-react";
import { Token } from "@/components/mission/mission-map";
import { type Place, StopHeader, Tag } from "@/components/mission/stop-header";
import { useTr } from "#tr";
export function LessonHeader({ id, place, title, summary, minutes }: { id: string; place: Place; title: string; summary: string; minutes: number }) {
  const tr = useTr();
  const at = place.stops.findIndex((s) => s.id === id), done = !!place.stops[at]?.done;
  return <StopHeader place={place} current={id} trailLabel={tr("Lessons in this level")} title={title} description={summary} symbol={<Token shape="oval" icon={done ? Check : BookOpen} state={done ? "done" : "open"} />}
    meta={<><Tag><BookOpen aria-hidden />{tr("Lesson {n} of {n2}", { n: at + 1, n2: place.stops.length })}</Tag><Tag><Clock aria-hidden />{tr("About {minutes} minutes", { minutes })}</Tag>{done && <Tag><Check aria-hidden />{tr("Done")}</Tag>}</>} />;
}
