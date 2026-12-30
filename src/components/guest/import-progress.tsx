"use client";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button, Modal, Notice } from "@/components/ui";
import { useSubmit } from "@/components/ui/action";
import { api } from "@/lib/client";
import { clearGuest, useGuest } from "./store";
import { useTr } from "#tr";

/** Asks instead of importing silently: on a shared school computer the progress may belong to somebody else. */
export function ImportProgress({ name }: { name: string }) {
  const tr = useTr();
  const g = useGuest(), s = useSubmit(), [later, setLater] = useState(false), [saved, setSaved] = useState(false), [, start] = useTransition(), { router } = s;
  // First the refresh (XP in the menu), then the map. Both at the same time can leave the page on its loading screen.
  useEffect(() => { if (saved) router.push("/student/missions"); }, [saved, router]);
  const lessons = Object.entries(g.lessons), missions = Object.entries(g.missions).filter(([, m]) => m.passed || m.draft), passed = missions.filter(([, m]) => m.passed).length;
  if (!lessons.length && !missions.length) return null;
  const add = () => s.submit(async () => {
    const r = await api<{ xp: number; lessons: number; missions: number }>("/api/student/import", "POST", {
      lessons: lessons.map(([id, answers]) => ({ id, answers })),
      missions: missions.map(([id, m]) => ({ id, passed: m.passed, hints: m.clean ? 0 : Math.max(m.hints.length, m.assisted ? 1 : 0), work: m.passed ? m.passedWork : m.draft })),
    });
    clearGuest();
    toast.success(r.xp ? tr("Progress saved. +{xp} XP", { xp: r.xp }) : tr("Progress saved."));
    start(() => { router.refresh(); setSaved(true); });
  });
  return <Modal open={!later} onOpenChange={(o) => !o && !s.busy && setLater(true)} title={tr("Add your earlier progress?")} description={tr("On this computer, {n} and {n2} were finished before you logged in. Was that you, {n3}?", { n: tr(lessons.length === 1 ? "{n} lesson" : "{n} lessons", { n: lessons.length }), n2: tr(passed === 1 ? "{n} mission" : "{n} missions", { n: passed }), n3: name.split(" ")[0] })}>
    {s.error && <Notice tone="danger" className="mb-3">{s.error}</Notice>}
    <div className="flex flex-wrap justify-end gap-2"><Button variant="ghost" disabled={s.busy} onClick={clearGuest}>{tr("No, delete it")}</Button><Button loading={s.busy} onClick={add}>{tr("Yes, add it to my account")}</Button></div></Modal>;
}
