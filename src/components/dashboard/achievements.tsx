import { ArrowRight, Braces, Bug, Check, FileCode, GitBranch, Lock, Repeat, Sprout, Trophy, Workflow } from "lucide-react";
import { date } from "@/components/mission/labels";
import { Progress } from "@/components/ui";
import Link from "@/components/ui/link";
import type { getAchievements } from "@/features/gamification/service";
import { cn } from "@/lib/utilities/cn";
import { WorldScene, worldColor } from "./world-scene";
import { useTr } from "#tr";
const ICONS = { Sprout, Workflow, GitBranch, Repeat, Bug, FileCode, Braces, Trophy };
type Items = Awaited<ReturnType<typeof getAchievements>>;
export function Medal({ icon, earned, className }: { icon: string; earned: boolean; className?: string }) {
  const Icon = ICONS[icon as keyof typeof ICONS] ?? Trophy;
  return <span aria-hidden className={cn("medal grid size-12 shrink-0 place-items-center", earned ? "bg-[#ffc83d] text-[#2b1d00]" : "bg-muted text-muted-foreground", className)}><Icon className="size-[42%]" /></span>;
}
export const Achievements = ({ items }: { items: Items }) => { const tr = useTr(); return (
  <ul className="grid gap-x-6 gap-y-5 sm:grid-cols-2 2xl:grid-cols-4">{items.map((a) => <li key={a.id} className="flex gap-3"><Medal icon={a.icon} earned={!!a.earnedAt} />
    <div className="min-w-0 flex-1"><p className="text-sm font-medium">{tr(a.title)}</p>{a.earnedAt ? <p className="mt-1 text-xs text-good">{tr("Earned {n}", { n: tr(date(a.earnedAt)) })}</p> : <><Progress className="mt-2 h-1.5" value={(a.value / a.goal) * 100} label={tr("{title}: {value} of {goal}", { title: tr(a.title), value: a.value, goal: a.goal })} /><p className="mt-1 text-xs text-muted-foreground">{tr("{value} of {goal}", { value: a.value, goal: a.goal })}</p></>}</div></li>)}</ul>
); };
/** A medal that fills with the colour of its world, and turns to gold when it is earned. Needs --w around it. */
export function FillingMedal({ item: a, className }: { item: Items[number]; className?: string }) {
  if (a.earnedAt) return <Medal icon={a.icon} earned className={cn("shine", className)} />;
  const Icon = ICONS[a.icon as keyof typeof ICONS] ?? Trophy;
  return (
    <span aria-hidden className={cn("medal relative grid shrink-0 place-items-center bg-(--w)", className)}>
      <span className="medal absolute inset-1 overflow-hidden bg-card"><span className="absolute inset-x-0 bottom-0 bg-[color-mix(in_oklab,var(--w)_45%,var(--card))]" style={{ height: `${(a.value / a.goal) * 100}%` }} /></span>
      <Icon className="relative size-[40%] text-(--ink)" />
    </span>
  );
}
export interface NextStep { title: string; href: string | null }
/** Every medal stands in its own landscape, with one mark per step and a link to the next step that counts. */
export const Cabinet = ({ items, next }: { items: Items; next: Record<string, NextStep | undefined> }) => { const tr = useTr(); return (
  <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{items.map((a, i) => { const step = next[a.id]; return (
    <li key={a.id} data-badge={a.earnedAt ? "earned" : "open"} style={worldColor(i + 1)} className={cn("map-stop flex flex-col overflow-hidden rounded-2xl border-2 bg-card", a.earnedAt && "border-[#ffc83d]")}>
      <WorldScene position={i + 1} props={[[15, 42], [85, 36]]} className="grid h-40 shrink-0 place-items-center"><FillingMedal item={a} className="relative size-28" /></WorldScene>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-lg font-semibold leading-tight">{tr(a.title)}</h3><p className="mt-1 text-sm text-muted-foreground">{tr(a.description)}</p>
        {a.earnedAt ? <p className="mt-auto flex items-center gap-1.5 pt-4 text-sm font-semibold"><Check aria-hidden className="size-4 text-good" strokeWidth={3} />{tr("Earned {n}", { n: tr(date(a.earnedAt)) })}</p> : <>
          <div className="mt-auto flex items-center gap-3 pt-4"><div role="progressbar" aria-label={tr(a.title)} aria-valuenow={a.value} aria-valuemin={0} aria-valuemax={a.goal} className="flex flex-1 gap-1">{Array.from({ length: a.goal }, (_, n) => <span key={n} className={cn("h-2.5 flex-1 rounded-sm", n < a.value ? "bg-(--w)" : "bg-muted")} />)}</div><span className="whitespace-nowrap text-sm font-semibold tabular-nums">{tr("{value} of {goal}", { value: a.value, goal: a.goal })}</span></div>
          {step && (step.href ? <Link href={step.href} className="group mt-3 flex min-h-11 items-center gap-2 border-t pt-3 text-sm font-semibold text-(--ink)"><span className="min-w-0 flex-1 group-hover:underline">{tr("Next: {title}", { title: step.title })}</span><ArrowRight aria-hidden className="size-4 shrink-0 transition-transform group-hover:translate-x-0.5" /></Link>
            : <p className="mt-3 flex min-h-11 items-center gap-2 border-t pt-3 text-sm text-muted-foreground"><Lock aria-hidden className="size-4 shrink-0" />{step.title}</p>)}</>}
      </div>
    </li>); })}</ul>
); };
