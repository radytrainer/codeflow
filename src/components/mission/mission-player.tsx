"use client";
import { ArrowRight, Check, Lightbulb, RotateCcw, Send } from "lucide-react";
import Link from "@/components/ui/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { worldColor } from "@/components/dashboard/world-scene";
import { CodeWorkbench } from "@/components/code-editor/code-workbench";
import { SaveProgress } from "@/components/guest/save-progress";
import { saveGuestMission } from "@/components/guest/store";
import { FlowWorkbench } from "@/components/flowchart/flow-workbench";
import { ProgramViewer } from "@/components/flowchart/program-viewer";
import { Choice, OrderInput } from "@/components/lesson/order-input";
import { showRewards } from "@/components/lesson/rewards";
import { Button, Card, Notice, Select, Textarea } from "@/components/ui";
import { useSubmit } from "@/components/ui/action";
import { emptyFlowchart, type Flowchart } from "@/engine/flowchart/types";
import { BLOCK_NAMES } from "@/engine/learning/grading";
import type { MissionView, SubmitResult } from "@/features/submissions/service";
import { api, messageOf } from "@/lib/client";
import { cn } from "@/lib/utilities/cn";
import { date, DIFFICULTY, MODE_NAMES } from "./labels";
import { STOPS, Token } from "./mission-map";
import { TestTable } from "./results";
import { type Place, StopHeader, Tag } from "./stop-header";
import { TutorPanel } from "./tutor-panel";
import { useTr } from "#tr";

type Lang = "FLOWCHART" | "PYTHON" | "JAVASCRIPT";
type Work = { language: Lang; flowchart: Flowchart; sources: { PYTHON: string; JAVASCRIPT: string }; answers: Record<string, string> };
export function MissionPlayer({ mission: m, place, preferred, next, guest }: { mission: MissionView; place: Place; preferred: "PYTHON" | "JAVASCRIPT"; next: { href: string; label: string }; guest?: boolean }) {
  const tr = useTr();
  const quiz = m.mode === "PREDICT" || m.mode === "ASSESSMENT", w = m.work;
  const [work, setWork] = useState<Work>(() => {
    const sources = { PYTHON: m.starter.python, JAVASCRIPT: m.starter.javascript }, saved = w?.language as Lang | undefined;
    // A row created only by opening a hint holds no work yet.
    const language: Lang = m.mode === "BUILD" ? "FLOWCHART" : m.mode === "CODE" ? (saved && saved !== "FLOWCHART" ? saved : preferred) : m.mode === "DEBUG" ? (saved ?? "FLOWCHART") : "FLOWCHART";
    if (w?.source && saved && saved !== "FLOWCHART") sources[saved] = w.source;
    const answers = Object.fromEntries(m.tasks.map((t) => [t.id, w?.answers[t.id] ?? (t.kind === "order" ? t.options.join("|") : "")]));
    return { language, flowchart: w?.flowchart ?? m.starter.flowchart ?? emptyFlowchart(), sources, answers };
  });
  const [result, setResult] = useState<SubmitResult | null>(null), [hints, setHints] = useState(m.hints), [saved, setSaved] = useState(""), [version, setVersion] = useState(0), s = useSubmit();
  const top = useRef<HTMLDivElement>(null), current = useRef(work), dirty = useRef(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const payload = (x = current.current) => ({ language: x.language, flowchart: quiz ? null : x.flowchart, source: x.language === "FLOWCHART" ? "" : x.sources[x.language], answers: quiz ? x.answers : {} });
  const save = async () => { dirty.current = false; if (guest) { saveGuestMission(m.id, () => ({ draft: payload() })); return setSaved(tr("Saved in this browser")); } try { await api(`/api/student/missions/${m.id}/draft`, "PUT", payload()); setSaved(tr("Draft saved")); } catch (e) { dirty.current = true; setSaved(`${tr("Not saved")}: ${messageOf(e)}`); } };
  const change = (p: Partial<Work>) => { current.current = { ...current.current, ...p }; setWork(current.current); dirty.current = true; setSaved(tr("Saving...")); clearTimeout(timer.current); timer.current = setTimeout(save, 1500); };
  const flush = useRef(save);
  useEffect(() => { flush.current = save; });
  useEffect(() => () => { clearTimeout(timer.current); if (dirty.current) void flush.current(); }, []);

  const submit = () => s.submit(async () => {
    clearTimeout(timer.current); dirty.current = false;
    const sent = payload(), r = await api<SubmitResult>(`/api/${guest ? "guest" : "student"}/missions/${m.id}/submit`, "POST", sent);
    if (guest) saveGuestMission(m.id, (g) => {
      // Predict shows the answers after the first try, so a later pass counts as assisted.
      const assisted = g.assisted || (m.mode === "PREDICT" && g.attempts > 0 && !g.passed), clean = g.clean || (r.passed && !assisted && !g.hints.length);
      r.attempts = g.attempts + 1;
      return { attempts: r.attempts, draft: sent, best: Math.max(g.best, r.score), assisted, clean, ...(r.passed ? { passed: true, passedWork: sent, explanation: r.explanation, solution: r.solution } : {}) };
    });
    setResult(r); setSaved(tr("Submitted")); showRewards(r, tr); if (!guest) s.router.refresh();
    requestAnimationFrame(() => top.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  });
  const hint = async () => { try { if (guest) { const { hints: h } = await api<{ hints: string[] }>(`/api/guest/missions/${m.id}/hint`, "POST", { count: hints.length + 1 }); saveGuestMission(m.id, () => ({ hints: h })); return setHints(h); } setHints((await api<{ hints: string[] }>(`/api/student/missions/${m.id}/hint`, "POST")).hints); } catch (e) { toast.error(messageOf(e)); } };
  const restart = () => { change({ flowchart: m.starter.flowchart ?? emptyFlowchart(), sources: { PYTHON: m.starter.python, JAVASCRIPT: m.starter.javascript } }); setVersion((v) => v + 1); };
  const passed = result?.passed || w?.passed, solution = result?.solution ?? m.solution, explanation = result?.explanation || m.explanation;
  const submitButton = <Button size="sm" loading={s.busy} onClick={submit}><Send />{tr("Submit")}</Button>;
  const tutor = <TutorPanel missionId={m.id} work={() => { const { language, flowchart, source } = payload(); return m.mode === "PREDICT" ? { language: "FLOWCHART", flowchart: m.starter.flowchart, source: "" } : { language, flowchart, source }; }} />;
  const answered = m.tasks.every((t) => work.answers[t.id]?.trim());
  const starter = useMemo(() => m.starter.flowchart, [m.starter.flowchart]);
  const { shape, icon } = STOPS[m.mode] ?? STOPS.BUILD, token = passed ? "done" : "open";
  const here = { ...place, stops: place.stops.map((x) => (x.id === m.id && passed ? { ...x, done: true } : x)) };
  return (
    <div style={worldColor(place.position)} className="space-y-5">
      <StopHeader place={here} current={m.id} trailLabel={tr("Missions in this level")} title={m.title} symbol={<Token shape={shape} icon={icon} state={token} />}
        meta={<><Tag>{tr(MODE_NAMES[m.mode])}</Tag><Tag>{tr(DIFFICULTY[m.difficulty])}</Tag>{m.kind === "CHALLENGE" && <Tag>{tr("Challenge")}</Tag>}{passed && <Tag><Check aria-hidden />{tr("Passed")}</Tag>}</>}
        actions={<><span className={saved ? "rounded-lg bg-card px-2.5 py-1 text-sm" : "sr-only"} aria-live="polite">{saved}</span>{!guest && tutor}</>} />
      <div ref={top} className="scroll-mt-16 space-y-3">
        {s.error && <Notice tone="danger">{s.error}</Notice>}
        {result && <Card data-testid="result" className={cn("space-y-4 rounded-2xl border-2 sm:p-6", result.passed && "border-(--w)")}><div className="flex flex-wrap items-center gap-x-5 gap-y-4"><Token shape={shape} icon={result.passed ? Check : RotateCcw} state={result.passed ? "done" : "open"} /><div className="min-w-0 flex-1 basis-40"><h2 className="text-2xl font-semibold">{result.passed ? tr("Mission passed") : tr("Not there yet")}</h2><p className="text-muted-foreground">{tr("Score {score}%. Attempt {attempts}.", { score: result.score, attempts: result.attempts })}</p></div>{result.passed && <Link href={next.href} className="play w-full justify-center text-lg sm:w-auto">{next.label}<ArrowRight aria-hidden className="size-5 shrink-0" /></Link>}</div>
          {result.notes.length > 0 && <ul className="list-disc space-y-1 pl-5 text-sm">{result.notes.map((n) => <li key={n}>{tr(n)}</li>)}</ul>}<TestTable tests={result.tests} /></Card>}
        {guest && passed && <SaveProgress />}
        {m.feedback.map((f) => <Notice key={f.id} tone={f.needsRevision ? "warn" : "neutral"}><p className="font-medium">{f.needsRevision ? tr("Your teacher asked for a revision") : tr("Feedback from your teacher")}</p><p className="mt-1 whitespace-pre-line">{f.message}</p><p className="mt-1 text-xs opacity-80">{f.teacher}, {tr(date(f.at))}</p></Notice>)}
        {passed && (explanation || solution) && <Card className="rounded-2xl"><h2 className="text-lg font-semibold">{tr("Why it works")}</h2><p className="mt-1 whitespace-pre-line text-sm">{explanation}</p>{solution && <details className="mt-3 text-sm"><summary className="cursor-pointer font-medium">{tr("Compare with a sample solution")}</summary><div className="mt-3 grid gap-3 md:grid-cols-2"><pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs">{solution.python}</pre><pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs">{solution.javascript}</pre></div></details>}</Card>}
      </div>
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <Card className="rounded-2xl sm:p-6"><h2 className="text-xl font-semibold">{tr("Problem")}</h2><p className="mt-2 max-w-[70ch] whitespace-pre-line text-[1.0625rem] leading-7">{m.problem}</p>{m.requiredBlocks.length > 0 && <p className="mt-3 text-sm">{tr("Use: {n}", { n: m.requiredBlocks.map((b) => tr(BLOCK_NAMES[b] ?? b)).join(", ") })}</p>}
          {m.predictInputs.length > 0 && <p className="mt-3 text-sm">{tr("The user enters:")}{" "}{m.predictInputs.map((i, n) => <code key={n} className="mr-1.5 rounded bg-muted px-1.5 py-0.5 font-mono">{i}</code>)}</p>}
          {m.hintsTotal > 0 && <div className="mt-4 border-t pt-4"><ol className="space-y-2 empty:hidden">{hints.map((h, i) => <li key={i} className="flex gap-2.5 rounded-xl bg-warn-soft px-3.5 py-2.5 text-sm"><Lightbulb className="mt-0.5 size-4 shrink-0 text-warn" />{h}</li>)}</ol>{hints.length < m.hintsTotal && <Button size="sm" variant="outline" className={cn(hints.length > 0 && "mt-3")} onClick={hint}><Lightbulb />{tr("Show hint {n} of {hintsTotal}", { n: hints.length + 1, hintsTotal: m.hintsTotal })}</Button>}{!hints.length && !passed && !guest && <p className="mt-2 text-xs text-muted-foreground">{tr("You earn 20 extra XP when you solve this without hints.")}</p>}</div>}</Card>
        {!quiz && <Card className="rounded-2xl sm:p-6"><h2 className="text-xl font-semibold">{tr("Example tests")}</h2><ul className="mt-2 divide-y text-sm">{m.tests.map((t) => <li key={t.name} className="grid grid-cols-2 gap-3 py-2"><span><span className="block text-xs text-muted-foreground">{tr("Input")}</span><span className="whitespace-pre-wrap font-mono">{t.inputs.join("\n") || tr("none")}</span></span><span><span className="block text-xs text-muted-foreground">{tr("Output")}</span><span className="whitespace-pre-wrap font-mono">{t.expected || tr("(nothing)")}</span></span></li>)}</ul>{m.hiddenTests > 0 && <p className="mt-2 text-xs text-muted-foreground">{tr(m.hiddenTests === 1 ? "{n} more hidden test runs when you submit." : "{n} more hidden tests run when you submit.", { n: m.hiddenTests })}</p>}</Card>}
      </div>
      {!quiz && <>
        <div className="flex flex-wrap items-center gap-2">{m.mode === "DEBUG" && <label className="flex items-center gap-2 text-sm">{tr("Repair it as")}<Select className="w-56" value={work.language} onChange={(e) => change({ language: e.target.value as Lang })}><option value="FLOWCHART">{tr("Flowchart")}</option><option value="PYTHON">{tr("Python")}</option><option value="JAVASCRIPT">{tr("JavaScript")}</option></Select></label>}<Button size="sm" variant="ghost" onClick={restart}>{tr("Start over")}</Button></div>
        <div className="h-[90dvh] min-h-[38rem]">{work.language === "FLOWCHART" ? <FlowWorkbench key={version} initial={work.flowchart} onChange={onFlow} brief={m.problem} leaveKey={result ?? s.error} actions={submitButton} name={m.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "flowchart"} />
          : <CodeWorkbench leaveKey={result ?? s.error} source={work.sources[work.language]} language={work.language === "PYTHON" ? "python" : "javascript"} onLanguage={(l) => change({ language: l === "python" ? "PYTHON" : "JAVASCRIPT" })} onSource={(src) => change({ sources: { ...current.current.sources, [current.current.language]: src } })} actions={submitButton} />}</div></>}
      {quiz && <div className={m.mode === "PREDICT" ? "grid gap-5 xl:grid-cols-[3fr_2fr]" : "mx-auto max-w-3xl"}>
        {starter && m.mode === "PREDICT" && <div className="min-w-0"><ProgramViewer key={String(!!result || !!w?.attempts)} chart={starter} python={m.starter.python} javascript={m.starter.javascript} inputs={m.predictInputs} runnable={!!result || !!w?.attempts} /></div>}
        <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); void submit(); }}>{m.tasks.map((t, i) => { const r = result?.tasks.find((x) => x.id === t.id); return <Card key={t.id} data-task={t.kind} className="rounded-2xl sm:p-6"><h2 className="mb-4 text-lg font-semibold" id={`q-${t.id}`}>{i + 1}. {t.prompt}</h2>
          {t.kind === "choice" ? <Choice name={t.id} options={t.options} labels={t.labels} value={work.answers[t.id]} onChange={(v) => change({ answers: { ...work.answers, [t.id]: v } })} /> : t.kind === "order" ? <OrderInput items={(work.answers[t.id] || t.options.join("|")).split("|")} labels={t.labels} onChange={(v) => change({ answers: { ...work.answers, [t.id]: v.join("|") } })} /> : <Textarea aria-labelledby={`q-${t.id}`} className="font-mono" value={work.answers[t.id]} onChange={(e) => change({ answers: { ...work.answers, [t.id]: e.target.value } })} />}
          {r && <Notice tone={r.correct ? "good" : "warn"} className="mt-3"><p className="font-medium">{r.correct ? tr("Correct") : tr("Not correct")}</p>{!r.correct && r.answer !== undefined && <p className="mt-1">{tr("Answer:")}{" "}<span className="whitespace-pre-wrap font-mono">{t.labels ? r.answer.split("|").map((a) => t.labels?.[a] ?? a).join("\n") : r.answer || tr("(nothing)")}</span></p>}{r.explanation && <p className="mt-1">{r.explanation}</p>}</Notice>}</Card>; })}
          <Button type="submit" size="lg" loading={s.busy} disabled={!answered}><Send />{tr("Submit answers")}</Button>{!answered && <span className="ml-3 text-sm text-muted-foreground">{tr("Answer every question first.")}</span>}</form></div>}
    </div>
  );
  function onFlow(c: Flowchart) { change({ flowchart: c }); }
}
