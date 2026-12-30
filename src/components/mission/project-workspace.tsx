"use client";
import { FolderOpen, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { CodeWorkbench } from "@/components/code-editor/code-workbench";
import { FlowWorkbench } from "@/components/flowchart/flow-workbench";
import { Button, Confirm, Empty, Field, Input, Modal } from "@/components/ui";
import { type BrowserProject, browserProjects, removeBrowserProject, saveBrowserProject } from "@/components/guest/projects";
import { emptyFlowchart, type Flowchart } from "@/engine/flowchart/types";
import type { CodeLanguage } from "@/features/execution/code-runner";
import { api, messageOf } from "@/lib/client";
import { cn } from "@/lib/utilities/cn";
import { date, LANGUAGE_NAMES } from "./labels";
import { TutorPanel } from "./tutor-panel";
import { useTr } from "#tr";

type Row = { id: string; name: string; language: string; updatedAt: string; browser?: boolean };
type Full = Row & { flowchart?: Flowchart | null; source: string };
export interface Template { id: string; title: string; description: string; flowchart: Flowchart; python: string; javascript: string }
type Doc = { id: string | null; name: string; flowchart: Flowchart; source: string; language: CodeLanguage; key: number };

function Projects({ rows, onPick, onDelete }: { rows: Row[]; onPick: (r: Row) => void; onDelete: (r: Row) => void }) {
  const tr = useTr();
  return <ul className="divide-y border-y">{rows.map((r) => <li key={r.id} className="flex items-center gap-2 py-2"><button type="button" className="flex-1 rounded text-left hover:text-primary" onClick={() => onPick(r)}><span className="block text-sm font-medium">{r.name}</span><span className="text-xs text-muted-foreground">{tr(LANGUAGE_NAMES[r.language])}, {tr(date(r.updatedAt, true))}</span></button><Button size="sm" variant="ghost" onClick={() => onDelete(r)} aria-label={tr("Delete {name}", { name: r.name })}>{tr("Delete")}</Button></li>)}</ul>;
}
/** Free practice. Projects are stored in the account, or for a visitor (`guest`) in the browser. */
export function ProjectWorkspace({ kind, templates, preferred = "python", tutor = true, guest = false }: { kind: "flow" | "code"; templates: Template[]; preferred?: CodeLanguage; tutor?: boolean; guest?: boolean }) {
  const tr = useTr();
  const [doc, setDoc] = useState<Doc>({ id: null, name: tr("Untitled"), flowchart: emptyFlowchart(), source: "", language: preferred, key: 0 });
  const [open, setOpen] = useState(false), [rows, setRows] = useState<Row[] | null>(null), [local, setLocal] = useState<BrowserProject[]>([]), [naming, setNaming] = useState(false), [busy, setBusy] = useState(false), [dirty, setDirty] = useState(false), [remove, setRemove] = useState<Row | null>(null), [pending, setPending] = useState<(() => void) | null>(null);
  const flow = useRef(doc.flowchart), text = useRef(doc.source), router = useRouter();
  useEffect(() => { const f = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); }; window.addEventListener("beforeunload", f); return () => window.removeEventListener("beforeunload", f); }, [dirty]);
  // A visitor often draws first and then clicks "Log in". Ask before the drawing is lost.
  useEffect(() => {
    if (!guest || !dirty) return;
    const f = (e: MouseEvent) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href^='/']") : null;
      if (!a || a.target || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); e.stopPropagation();
      const to = a.getAttribute("href")!;
      setPending(() => () => router.push(to));
    };
    document.addEventListener("click", f, true);
    return () => document.removeEventListener("click", f, true);
  }, [guest, dirty, router]);
  const guard = (fn: () => void) => (dirty ? setPending(() => fn) : fn());
  const load = (d: Omit<Doc, "key">, unsaved = false) => { flow.current = d.flowchart; text.current = d.source; setDoc((x) => ({ ...d, key: x.key + 1 })); setDirty(unsaved); setOpen(false); };
  const onFlow = useCallback((c: Flowchart) => { flow.current = c; setDirty(true); }, []);
  const store = async (name: string, id: string | null) => {
    setBusy(true);
    try {
      const body = { name, language: kind === "flow" ? "FLOWCHART" : doc.language.toUpperCase(), flowchart: kind === "flow" ? flow.current : null, source: kind === "flow" ? "" : text.current };
      const r = guest ? saveBrowserProject(body, id) : await api<{ id: string }>(id ? `/api/projects/${id}` : "/api/projects", id ? "PUT" : "POST", body);
      setDoc((d) => ({ ...d, id: r.id, name })); setDirty(false); setNaming(false); toast.success(guest ? tr("Saved as {name} in this browser.", { name }) : tr("Saved as {name}.", { name }));
    } catch (e) { toast.error(messageOf(e)); }
    setBusy(false);
  };
  const fits = (r: { language: string }) => (r.language === "FLOWCHART") === (kind === "flow");
  const list = async () => { setOpen(true); setLocal(browserProjects().filter(fits)); setRows(guest ? [] : null); if (guest) return; try { setRows((await api<Row[]>("/api/projects")).filter(fits)); } catch (e) { toast.error(messageOf(e)); setRows([]); } };
  const show = (p: Full, id: string | null, unsaved = false) => load({ id, name: p.name, flowchart: p.flowchart ?? emptyFlowchart(), source: p.source, language: p.language === "JAVASCRIPT" ? "javascript" : "python" }, unsaved);
  const pick = async (id: string) => { try { show(await api<Full>(`/api/projects/${id}`), id); } catch (e) { toast.error(messageOf(e)); } };
  // With an account, a project from the browser opens as an unsaved copy, so that Save puts it in the account.
  const browserList = <Projects rows={local} onPick={(r) => guard(() => { const p = local.find((x) => x.id === r.id); if (p) show(p, guest ? p.id : null, !guest); })} onDelete={(r) => setRemove({ ...r, browser: true })} />;
  // Switching the language translates the code. Switching back without changes restores the original, with its comments.
  const twin = useRef<{ language: CodeLanguage; source: string; made: string } | null>(null);
  const changeLanguage = (language: CodeLanguage, converted?: string) => {
    const t = twin.current, back = t?.language === language && t.made === doc.source ? t.source : undefined, source = back ?? converted ?? doc.source;
    twin.current = { language: doc.language, source: doc.source, made: source };
    text.current = source; setDoc((d) => ({ ...d, language, source })); if (!doc.source.trim()) return;
    setDirty(true);
    if (back === undefined) toast(converted === undefined ? tr("This code could not be translated, so it was not changed.") : tr("Translated to {n}.", { n: LANGUAGE_NAMES[language.toUpperCase()] }));
  };
  const save = () => (doc.id ? void store(doc.name, doc.id) : setNaming(true)), saveNow = useRef(save);
  useEffect(() => { saveNow.current = save; });
  useEffect(() => {
    const f = (e: globalThis.KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "s") { e.preventDefault(); if (!e.repeat && !document.querySelector("[role=dialog]")) saveNow.current(); } };
    window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f);
  }, []);
  const actions = <>{tutor && <TutorPanel work={() => ({ language: kind === "flow" ? "FLOWCHART" : doc.language.toUpperCase(), flowchart: kind === "flow" ? flow.current : null, source: kind === "flow" ? "" : doc.source })} />}<Button size="sm" variant="outline" onClick={list}><FolderOpen />{tr("Open")}</Button><Button size="sm" variant="outline" loading={busy} onClick={save} title={tr("Save (Ctrl + S)")}><Save />{tr("Save")}</Button><Button size="sm" variant="ghost" onClick={() => setNaming(true)}>{tr("Save as")}</Button></>;
  return (
    <div className={cn("flex h-[calc(100dvh-5.5rem)] min-h-[36rem] flex-col gap-3", !guest && "lg:h-[calc(100dvh-3rem)]")}>
      <div className="flex flex-wrap items-baseline gap-x-3"><h1 className="text-xl font-semibold">{kind === "flow" ? tr("Flowchart workspace") : tr("Code workspace")}</h1><p className="text-sm text-muted-foreground" data-testid="project-name">{doc.name}{dirty ? ` (${tr("not saved")})` : ""}</p>{guest && <p className="ml-auto text-sm text-muted-foreground">{tr("You can use this without an account. Projects are saved in this browser.")}</p>}</div>
      <div className="min-h-0 flex-1">{kind === "flow" ? <FlowWorkbench key={doc.key} initial={doc.flowchart} onChange={onFlow} actions={actions} name={doc.name} />
        : <CodeWorkbench key={doc.key} source={doc.source} language={doc.language} onLanguage={changeLanguage} onSource={(source) => { text.current = source; setDoc((d) => ({ ...d, source })); setDirty(true); }} actions={actions} />}</div>
      <Modal open={naming} onOpenChange={setNaming} title={doc.id ? tr("Save a copy") : tr("Save project")}><form onSubmit={(e) => { e.preventDefault(); void store(String(new FormData(e.currentTarget).get("name")).trim(), null); }} className="space-y-4"><Field label={tr("Project name")}><Input name="name" required maxLength={100} defaultValue={doc.id ? tr("{name} copy", { name: doc.name }) : doc.name === tr("Untitled") ? "" : doc.name} autoFocus /></Field>{guest && <p className="text-sm text-muted-foreground">{tr("The project stays in this browser. After you log in, you can open it there and save it in your account.")}</p>}<Button type="submit" loading={busy}>{tr("Save project")}</Button></form></Modal>
      <Modal open={open} onOpenChange={setOpen} title={tr("Open")} wide><Button variant="soft" size="sm" onClick={() => guard(() => load({ id: null, name: tr("Untitled"), flowchart: emptyFlowchart(), source: "", language: doc.language }))}>{tr("New empty project")}</Button>
        <h3 className="mb-2 mt-5 font-semibold">{guest ? tr("Saved in this browser") : tr("Your projects")}</h3>{guest && local.length ? browserList : !rows ? <p className="text-sm text-muted-foreground">{tr("Loading...")}</p> : !rows.length ? <Empty title={tr("No saved projects yet")} /> : <Projects rows={rows} onPick={(r) => guard(() => void pick(r.id))} onDelete={setRemove} />}{!guest && local.length > 0 && <><h3 className="mb-2 mt-5 font-semibold">{tr("Saved in this browser")}</h3><p className="mb-2 text-sm text-muted-foreground">{tr("Made on this computer without an account. Open one and save it to keep it in your account.")}</p>{browserList}</>}
        <h3 className="mb-2 mt-5 font-semibold">{tr("Templates")}</h3><ul className="grid gap-2 sm:grid-cols-2">{templates.map((t) => <li key={t.id}><button type="button" className="h-full w-full rounded-lg border p-3 text-left hover:border-primary" onClick={() => guard(() => load({ id: null, name: t.title, flowchart: t.flowchart, source: doc.language === "python" ? t.python : t.javascript, language: doc.language }))}><span className="block text-sm font-medium">{t.title}</span><span className="text-xs text-muted-foreground">{t.description}</span></button></li>)}</ul></Modal>
      <Confirm open={!!pending} onOpenChange={(o) => !o && setPending(null)} title={tr("Discard unsaved changes?")} description={tr("The current project has changes that are not saved.")} action={tr("Discard changes")} onConfirm={() => pending?.()} />
      <Confirm open={!!remove} onOpenChange={(o) => !o && setRemove(null)} title={tr("Delete {name}?", { name: remove?.name ?? "" })} description={tr("The project is removed permanently.")} action={tr("Delete project")} onConfirm={async () => { const r = remove!; try { if (r.browser) { removeBrowserProject(r.id); setLocal((x) => x.filter((y) => y.id !== r.id)); } else { await api(`/api/projects/${r.id}`, "DELETE"); setRows((x) => x?.filter((y) => y.id !== r.id) ?? null); } if (doc.id === r.id) setDoc((d) => ({ ...d, id: null })); toast.success(tr("Project deleted.")); } catch (e) { toast.error(messageOf(e)); } }} />
    </div>
  );
}
