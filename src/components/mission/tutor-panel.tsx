"use client";
import { MessageCircleQuestion } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, Input, Modal, Notice } from "@/components/ui";
import type { Flowchart } from "@/engine/flowchart/types";
import { api, messageOf } from "@/lib/client";
import { useTr } from "#tr";
type Line = { from: "you" | "tutor"; text: string; builtIn?: boolean };
const ASK = ["Explain my program line by line", "Why is my result wrong?", "How do Python and JavaScript differ here?", "What should I practise next?"];
export function TutorPanel({ work, missionId }: { work: () => { language: string; flowchart?: Flowchart | null; source: string }; missionId?: string }) {
  const tr = useTr();
  const [open, setOpen] = useState(false), [lines, setLines] = useState<Line[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState(""), end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [lines, busy]);
  const ask = async (question: string, shown = question) => {
    if (question.trim().length < 2 || busy) return;
    setLines((l) => [...l, { from: "you", text: shown }]); setBusy(true); setError("");
    try { const r = await api<{ reply: string; source: string }>("/api/tutor", "POST", { question, missionId, ...work() }); setLines((l) => [...l, { from: "tutor", text: r.reply, builtIn: r.source === "built-in" }]); } catch (e) { setError(messageOf(e)); }
    setBusy(false);
  };
  return <><Button size="sm" variant="outline" onClick={() => setOpen(true)}><MessageCircleQuestion />{tr("Tutor")}</Button>
    <Modal open={open} onOpenChange={setOpen} title={tr("Tutor")} description={tr("Ask about the work on your screen. The tutor guides you with questions and does not give away the solution.")} wide>
      <div className="max-h-[45dvh] space-y-3 overflow-y-auto" role="log" aria-live="polite">{lines.map((l, i) => <div key={i} className={`max-w-[85%] whitespace-pre-line rounded-lg px-3.5 py-2.5 text-sm ${l.from === "you" ? "ml-auto bg-accent" : "bg-muted"}`}>{l.builtIn ? l.text.split("\n").map((x) => { const [, start, text] = /^(\s*(?:- )?)(.*)$/.exec(x)!; return start + tr(text); }).join("\n") : l.text}{l.builtIn && <span className="mt-1.5 block text-xs text-muted-foreground">{tr("Built-in tutor")}</span>}</div>)}{busy && <p className="text-sm text-muted-foreground">{tr("Looking at your work...")}</p>}<div ref={end} /></div>
      {error && <Notice tone="danger" className="mt-3">{error}</Notice>}
      {!lines.length && <div className="flex flex-wrap gap-2">{ASK.map((q) => <Button key={q} size="sm" variant="soft" onClick={() => ask(q, tr(q))}>{tr(q)}</Button>)}</div>}
      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); const q = String(new FormData(e.currentTarget).get("q")); e.currentTarget.reset(); void ask(q); }}><Input name="q" aria-label={tr("Your question")} placeholder={tr("Why does my loop never stop?")} maxLength={600} autoComplete="off" /><Button type="submit" loading={busy}>{tr("Ask")}</Button></form>
    </Modal></>;
}
