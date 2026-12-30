"use client";
import { ArrowRight, BookOpen, Check, CircleHelp, Flag, ListOrdered, Loader2, type LucideIcon, Play } from "lucide-react";
import Link from "@/components/ui/link";
import { type ReactNode, useState } from "react";
import { worldColor } from "@/components/dashboard/world-scene";
import { ProgramViewer } from "@/components/flowchart/program-viewer";
import type { Shape } from "@/components/mission/mission-map";
import { StopSymbol } from "@/components/mission/stop-header";
import { Button, Notice } from "@/components/ui";
import { useSubmit } from "@/components/ui/action";
import type { Flowchart } from "@/engine/flowchart/types";
import { api } from "@/lib/client";
import { cn } from "@/lib/utilities/cn";
import { saveGuestLesson } from "@/components/guest/store";
import { Choice, OrderInput } from "./order-input";
import { showRewards } from "./rewards";
import { useTr } from "#tr";

export interface LessonPart { id: string; kind: string; body: { title?: string; text?: string; flowchart?: Flowchart; inputs?: string[]; note?: string; question?: string; prompt?: string; options?: string[]; items?: string[]; labels?: Record<string, string> } }
type Reply = { correct: boolean; explain: string };
/** A lesson is drawn as a flowchart: reading is a process, an example is output and a question is a decision. */
const PARTS: Record<string, { shape: Shape; icon: LucideIcon }> = { text: { shape: "rect", icon: BookOpen }, example: { shape: "slant", icon: Play }, quiz: { shape: "diamond", icon: CircleHelp }, order: { shape: "hexagon", icon: ListOrdered } };

/** One step on the road. `reached` colours the symbol, `passed` colours the road that leads to the next step. */
function Step({ shape, icon, reached, passed, last, children }: { shape: Shape; icon: LucideIcon; reached: boolean; passed?: boolean; last?: boolean; children: ReactNode }) {
  return (
    <li className="sm:grid sm:grid-cols-[4rem_minmax(0,1fr)] sm:gap-6">
      <div className="flex flex-col items-center"><StopSymbol shape={shape} icon={icon} state={reached ? "done" : "open"} className="size-14 sm:size-16" />{!last && <span aria-hidden className={cn("my-1 h-5 w-1.5 rounded-full transition-colors duration-500 sm:h-auto sm:flex-1", passed ? "bg-(--w)" : "bg-border")} />}</div>
      <div className={cn("min-w-0 pt-2 sm:pt-3", !last && "pb-8 sm:pb-12")}>{children}</div>
    </li>
  );
}
function Question({ base, part, onCorrect, solved }: { base: string; part: LessonPart; onCorrect: (answer: string) => void; solved: boolean }) {
  const tr = useTr();
  const { body } = part, order = part.kind === "order", s = useSubmit();
  const [choice, setChoice] = useState(""), [items, setItems] = useState(body.items ?? []), [reply, setReply] = useState<Reply | null>(null);
  const answer = order ? items.join("|") : choice, locked = solved && !!reply?.correct;
  return <section data-question={part.kind} className={cn("rounded-2xl border-2 bg-card p-4 transition-colors sm:p-6", locked && "border-(--w)")}><h2 className="mb-5 text-xl font-semibold">{body.question ?? body.prompt}</h2>
    {order ? <OrderInput items={items} labels={body.labels} disabled={locked} onChange={(i) => { setItems(i); setReply(null); }} /> : <Choice name={part.id} options={body.options ?? []} labels={body.labels} value={choice} disabled={locked} onChange={(v) => { setChoice(v); setReply(null); }} />}
    {reply && <Notice tone={reply.correct ? "good" : "warn"} className="mt-4 text-base">{reply.correct && <span className="mb-0.5 flex items-center gap-1.5 font-semibold"><Check aria-hidden className="size-5" />{tr("Correct")}</span>}{reply.explain}</Notice>}{s.error && <Notice tone="danger" className="mt-4">{s.error}</Notice>}
    {!locked && <Button className="mt-5 w-full sm:w-auto" size="lg" loading={s.busy} disabled={!answer} onClick={() => s.submit(async () => { const r = await api<Reply>(`${base}/check`, "POST", { contentId: part.id, answer }); setReply(r); if (r.correct) onCorrect(answer); })}>{tr("Check answer")}</Button>}</section>;
}
export function LessonPlayer({ id, position, content, done, next, guest }: { id: string; position: number; content: LessonPart[]; done: boolean; next: { href: string; label: string }; guest?: boolean }) {
  const tr = useTr();
  const base = `/api/${guest ? "guest" : "student"}/lessons/${id}`;
  const [answers, setAnswers] = useState<Record<string, string>>({}), [finished, setFinished] = useState(done), s = useSubmit();
  const questions = content.filter((c) => c.kind === "quiz" || c.kind === "order"), open = questions.filter((c) => !answers[c.id]).length;
  const firstOpen = finished ? -1 : content.findIndex((c) => questions.includes(c) && !answers[c.id]), reached = (i: number) => firstOpen < 0 || i < firstOpen;
  return (
    <ol style={worldColor(position)} className="mt-8 pb-8 sm:mt-10 sm:px-6">
      {content.map((c, i) => {
        const part = PARTS[c.kind] ?? PARTS.text, asks = questions.includes(c), ok = asks ? finished || !!answers[c.id] : reached(i);
        return <Step key={c.id} shape={part.shape} icon={asks && ok ? Check : part.icon} reached={ok} passed={reached(i)}>
          {asks ? <Question base={base} part={c} solved={!!answers[c.id]} onCorrect={(a) => setAnswers((x) => ({ ...x, [c.id]: a }))} />
            : <section><h2 className="text-2xl font-semibold">{c.body.title}</h2><p className="mt-3 max-w-[62ch] whitespace-pre-line text-[1.0625rem] leading-8">{c.kind === "example" ? c.body.note : c.body.text}</p>{c.kind === "example" && c.body.flowchart && <div className="mt-5"><ProgramViewer chart={c.body.flowchart} inputs={c.body.inputs} /></div>}</section>}
        </Step>;
      })}
      <Step shape="oval" icon={Flag} reached={finished} last>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-[#0d2a20] p-5 text-white sm:p-6">
          <div role="status"><p className="font-display text-2xl font-semibold leading-tight">{finished ? tr("Lesson completed.") : open ? tr("Almost at the End") : tr("All answers are correct")}</p>{!finished && <p className="mt-1 text-white/80">{open ? tr(open === 1 ? "{n} question left to answer correctly" : "{n} questions left to answer correctly", { n: open }) : tr("Complete the lesson to continue on the road.")}</p>}</div>
          {finished ? <Link href={next.href} className="play w-full justify-center text-lg sm:w-auto">{next.label}<ArrowRight aria-hidden className="size-5 shrink-0" /></Link>
            : <button type="button" className="play w-full justify-center text-lg disabled:pointer-events-none disabled:opacity-45 sm:w-auto" disabled={open > 0 || s.busy} onClick={() => s.submit(async () => { showRewards(await api(`${base}/complete`, "POST", { answers }), tr); if (guest) saveGuestLesson(id, answers); setFinished(true); s.router.refresh(); })}>{s.busy && <Loader2 aria-hidden className="size-5 animate-spin" />}{tr("Complete lesson")}</button>}
        </div>
        {s.error && <Notice tone="danger" className="mt-4">{s.error}</Notice>}
      </Step>
    </ol>
  );
}
