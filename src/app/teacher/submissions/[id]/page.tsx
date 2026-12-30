import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { ProgramViewer } from "@/components/flowchart/program-viewer";
import { date, LANGUAGE_NAMES, StatusBadge } from "@/components/mission/labels";
import { TestTable } from "@/components/mission/results";
import { FeedbackForm } from "@/components/teacher/forms";
import { SourceView } from "@/components/teacher/source-view";
import { Badge, Card, Empty, Notice, PageHeader } from "@/components/ui";
import type { Flowchart } from "@/engine/flowchart/types";
import { requireStudent } from "@/features/analytics/service";
import { db } from "@/lib/database/client";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Submission" };
export default async function Submission({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ v?: string }> }) {
  const u = await teacherPage(), { id } = await params, s = await db.studentSubmission.findUnique({ where: { id }, include: { user: { select: { name: true } }, mission: { include: { tasks: { orderBy: { position: "asc" } } } }, feedback: { orderBy: { createdAt: "desc" }, include: { teacher: { select: { name: true } } } }, versions: { orderBy: { version: "desc" }, include: { results: true } } } });
  if (!s) notFound();
  await requireStudent(u, s.userId).catch(() => notFound());
  const want = Number((await searchParams).v), v = s.versions.find((x) => x.version === want) ?? s.versions[0], answers = (v?.answers ?? {}) as Record<string, string>, quiz = ["PREDICT", "ASSESSMENT"].includes(s.mission.mode);
  return <div className="space-y-5"><PageHeader title={s.mission.title} description={<><Link href={`/teacher/students/${s.userId}`} className="font-medium text-primary hover:underline">{s.user.name}</Link>, {s.attempts} attempts, {s.hintsUsed} hints used, best score {s.bestScore}%</>} actions={<StatusBadge status={s.status} />} />
    {!v ? <Empty title="This student has not submitted yet" /> : <div className="grid items-start gap-5 xl:grid-cols-[1fr_20rem]"><div className="min-w-0 space-y-5">
      <Card><h2 className="mb-1 font-semibold">Attempt {v.version}</h2><p className="mb-4 text-sm text-muted-foreground">{date(v.createdAt, true)}. {quiz ? "Answers" : LANGUAGE_NAMES[v.language]}. Score {v.score}%.</p>
        {quiz ? <ol className="space-y-3 text-sm">{s.mission.tasks.map((t) => <li key={t.id}><p className="font-medium">{t.prompt}</p><p>Answer given: <span className="whitespace-pre-wrap font-mono">{answers[t.id]?.replaceAll("|", ", ") || "none"}</span></p><p className="text-muted-foreground">Expected: <span className="whitespace-pre-wrap font-mono">{t.answer.replaceAll("|", ", ") || "(nothing)"}</span></p></li>)}</ol>
          : v.language === "FLOWCHART" ? v.flowchart && <div data-testid="submitted-flowchart"><ProgramViewer chart={v.flowchart as unknown as Flowchart} inputs={v.results[0]?.inputs} /></div> : <SourceView source={v.source} language={v.language === "PYTHON" ? "python" : "javascript"} />}</Card>
      {(v.results.length > 0 || v.notes.length > 0) && <Card><h2 className="mb-3 font-semibold">Test results</h2>{v.notes.length > 0 && <ul className="mb-3 list-disc pl-5 text-sm">{v.notes.map((n) => <li key={n}>{n}</li>)}</ul>}<TestTable tests={v.results} /></Card>}</div>
      <div className="space-y-5"><Card><h2 className="mb-3 font-semibold">Your feedback</h2><FeedbackForm submissionId={id} /></Card>{s.feedback.map((f) => <Notice key={f.id}><p className="whitespace-pre-line">{f.message}</p><p className="mt-1.5 text-xs text-muted-foreground">{f.teacher.name}, {date(f.createdAt)}, on attempt {f.version}{f.needsRevision ? ". Revision requested." : ""}</p></Notice>)}
        <Card><h2 className="mb-2 font-semibold">All attempts</h2><ul className="text-sm">{s.versions.map((x) => <li key={x.id}><Link href={`?v=${x.version}`} aria-current={x.id === v.id} className={`-mx-2 flex items-center gap-2 rounded-lg px-2 py-1.5 ${x.id === v.id ? "bg-accent" : "hover:bg-muted"}`}><span className="flex-1">Attempt {x.version}</span><span className="text-muted-foreground">{x.score}%</span><Badge tone={x.passed ? "good" : "warn"}>{x.passed ? "Passed" : "Not passed"}</Badge></Link></li>)}</ul></Card></div></div>}</div>;
}
