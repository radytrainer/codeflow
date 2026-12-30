"use client";
import { ArrowDown, ArrowUp, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Button, Card, Check, Field, Input, Notice, Select, Textarea } from "@/components/ui";
import { useSubmit } from "@/components/ui/action";
import { api } from "@/lib/client";
import type { LevelOption } from "./mission-editor";
export type Section = { kind: "text"; title: string; text: string } | { kind: "example"; title: string; python: string; inputs: string[]; note: string } | { kind: "quiz"; question: string; options: string[]; answer: string; explain: string } | { kind: "order"; prompt: string; items: string[] };
export interface LessonDraft { levelId: string; title: string; summary: string; minutes: number; published: boolean; sections: Section[] }
const NAMES = { text: "Text", example: "Example program", quiz: "Question", order: "Put in order" };
const NEW: Record<Section["kind"], () => Section> = { text: () => ({ kind: "text", title: "", text: "" }), example: () => ({ kind: "example", title: "", python: "", inputs: [], note: "" }), quiz: () => ({ kind: "quiz", question: "", options: ["", ""], answer: "", explain: "" }), order: () => ({ kind: "order", prompt: "", items: ["", ""] }) };
export function LessonEditor({ id, initial, levels }: { id: string | null; initial: LessonDraft; levels: LevelOption[] }) {
  const [d, setD] = useState(initial), s = useSubmit(), set = (p: Partial<LessonDraft>) => setD((x) => ({ ...x, ...p }));
  const part = (i: number, p: object) => set({ sections: d.sections.map((x, n) => (n === i ? ({ ...x, ...p } as Section) : x)) });
  const move = (i: number, by: number) => { const n = [...d.sections]; [n[i], n[i + by]] = [n[i + by], n[i]]; set({ sections: n }); };
  const save = () => s.submit(async () => {
    const full = (x: string[]) => x.filter((o) => o.trim());
    const body = { ...d, sections: d.sections.map((x) => (x.kind === "quiz" ? { ...x, options: full(x.options) } : x.kind === "order" ? { ...x, items: full(x.items) } : x)) };
    const r = await api<{ id: string }>(id ? `/api/teacher/lessons/${id}` : "/api/teacher/lessons", id ? "PUT" : "POST", body);
    toast.success("Lesson saved."); if (id) s.router.refresh(); else s.router.replace(`/teacher/lessons/${r.id}`);
  });
  return <form className="max-w-4xl space-y-5" onSubmit={(e) => { e.preventDefault(); void save(); }}>
    <Card className="grid gap-4 sm:grid-cols-2"><Field label="Title" className="sm:col-span-2"><Input name="title" value={d.title} required minLength={2} maxLength={120} onChange={(e) => set({ title: e.target.value })} /></Field><Field label="Short summary" className="sm:col-span-2"><Input value={d.summary} maxLength={300} onChange={(e) => set({ summary: e.target.value })} /></Field><Field label="Level"><Select value={d.levelId} onChange={(e) => set({ levelId: e.target.value })}>{levels.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}</Select></Field><Field label="Minutes"><Input type="number" min={1} max={120} value={d.minutes} onChange={(e) => set({ minutes: Number(e.target.value) })} /></Field><Check label="Published" checked={d.published} onChange={(e) => set({ published: e.target.checked })} /></Card>
    {d.sections.map((x, i) => <Card key={i} className="space-y-3"><div className="flex items-center"><h2 className="flex-1 font-semibold">{i + 1}. {NAMES[x.kind]}</h2><Button size="icon" variant="ghost" aria-label="Move section up" disabled={!i} onClick={() => move(i, -1)}><ArrowUp /></Button><Button size="icon" variant="ghost" aria-label="Move section down" disabled={i === d.sections.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button><Button size="icon" variant="ghost" aria-label="Remove section" onClick={() => set({ sections: d.sections.filter((_, n) => n !== i) })}><Trash2 /></Button></div>
      {x.kind === "text" && <><Field label="Heading"><Input value={x.title} required onChange={(e) => part(i, { title: e.target.value })} /></Field><Field label="Text"><Textarea className="min-h-32" value={x.text} required onChange={(e) => part(i, { text: e.target.value })} /></Field></>}
      {x.kind === "example" && <><Field label="Heading"><Input value={x.title} required onChange={(e) => part(i, { title: e.target.value })} /></Field><Field label="Python program" help="The flowchart and JavaScript are generated from it."><Textarea className="min-h-32 font-mono" spellCheck={false} value={x.python} required onChange={(e) => part(i, { python: e.target.value })} /></Field><Field label="Inputs, one per line"><Textarea className="font-mono" value={x.inputs.join("\n")} onChange={(e) => part(i, { inputs: e.target.value === "" ? [] : e.target.value.split("\n") })} /></Field><Field label="Note"><Textarea value={x.note} onChange={(e) => part(i, { note: e.target.value })} /></Field></>}
      {x.kind === "quiz" && <><Field label="Question"><Input value={x.question} required onChange={(e) => part(i, { question: e.target.value })} /></Field><Field label="Options, one per line"><Textarea value={x.options.join("\n")} onChange={(e) => part(i, { options: e.target.value.split("\n") })} /></Field><Field label="Correct option"><Select value={x.answer} onChange={(e) => part(i, { answer: e.target.value })}><option value="">Choose the correct option</option>{x.options.filter((o) => o.trim()).map((o, n) => <option key={n} value={o}>{o}</option>)}</Select></Field><Field label="Explanation"><Input value={x.explain} onChange={(e) => part(i, { explain: e.target.value })} /></Field></>}
      {x.kind === "order" && <><Field label="Task"><Input value={x.prompt} required onChange={(e) => part(i, { prompt: e.target.value })} /></Field><Field label="Items in the correct order, one per line"><Textarea value={x.items.join("\n")} onChange={(e) => part(i, { items: e.target.value.split("\n") })} /></Field></>}</Card>)}
    <div className="flex flex-wrap gap-2">{(Object.keys(NAMES) as Section["kind"][]).map((k) => <Button key={k} size="sm" variant="outline" onClick={() => set({ sections: [...d.sections, NEW[k]()] })}>Add {NAMES[k].toLowerCase()}</Button>)}</div>
    {s.error && <Notice tone="danger">{s.error}</Notice>}<Button type="submit" loading={s.busy}>Save lesson</Button></form>;
}
