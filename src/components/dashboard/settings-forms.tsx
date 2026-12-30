"use client";
import { Check, EyeOff, Loader2 } from "lucide-react";
import { useTheme } from "next-themes";
import { type ReactNode, useEffect, useState } from "react";
import { toast } from "sonner";
import { Notice } from "@/components/ui";
import { useSubmit } from "@/components/ui/action";
import { api } from "@/lib/client";
import { cn } from "@/lib/utilities/cn";
import { useTr } from "#tr";

/** A radio button drawn as a card. The input stays in the page, so arrow keys and screen readers work as usual. */
function Choice({ name, value, checked, onPick, label, children }: { name: string; value: string; checked: boolean; onPick: () => void; label: string; children: ReactNode }) {
  return <label className="lift relative block cursor-pointer overflow-hidden rounded-xl border-2 bg-card has-checked:border-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring">
    <input type="radio" name={name} value={value} checked={checked} onChange={onPick} className="sr-only" />{children}
    <span className="flex items-center justify-between gap-2 border-t px-4 py-3 font-medium">{label}<span aria-hidden className={cn("grid size-6 place-items-center rounded-full border-2", checked ? "border-primary bg-primary text-primary-foreground" : "")}>{checked && <Check className="size-4" strokeWidth={3} />}</span></span></label>;
}
/** Saves one setting at once. When the server refuses, the old choice comes back. */
function useSetting<T>(key: string, initial: T) {
  const tr = useTr();
  const s = useSubmit(), [value, setValue] = useState(initial);
  const save = (next: T) => {
    if (s.busy || next === value) return;
    const before = value;
    setValue(next);
    void s.submit(async () => { try { await api("/api/account", "PATCH", { [key]: next }); } catch (e) { setValue(before); throw e; } toast.success(tr("Saved.")); s.router.refresh(); });
  };
  return { value, save, busy: s.busy, error: s.error };
}
const SAMPLES = { PYTHON: ["Python", "for i in range(3):\n    print(i)"], JAVASCRIPT: ["JavaScript", "for (let i = 0; i < 3; i++) {\n  console.log(i);\n}"] } as const;
export function LanguageCards({ initial }: { initial: keyof typeof SAMPLES }) {
  const tr = useTr();
  const s = useSetting("preferredLanguage", initial);
  return <fieldset aria-busy={s.busy}><legend className="sr-only">{tr("Preferred language")}</legend>{s.error && <Notice tone="danger" className="mb-3">{s.error}</Notice>}
    <div className="grid gap-4 sm:grid-cols-2">{(Object.keys(SAMPLES) as (keyof typeof SAMPLES)[]).map((k) => <Choice key={k} name="preferredLanguage" value={k} label={SAMPLES[k][0]} checked={s.value === k} onPick={() => s.save(k)}><pre aria-hidden className="h-24 overflow-hidden bg-muted px-4 py-3 font-mono text-[13px] leading-6">{SAMPLES[k][1]}</pre></Choice>)}</div></fieldset>;
}
export function LeaderboardSwitch({ initial, name, xp }: { initial: boolean; name: string; xp: number }) {
  const tr = useTr();
  const s = useSetting("showOnLeaderboard", initial), on = s.value;
  return <div>{s.error && <Notice tone="danger" className="mb-3">{s.error}</Notice>}
    <label className="flex cursor-pointer items-center justify-between gap-4"><span><span className="block font-medium">{tr("Show me on the leaderboard")}</span><span className="text-sm text-muted-foreground">{tr("Classmates can see your name and XP.")}</span></span>
      <span className="relative inline-flex shrink-0 items-center"><input type="checkbox" role="switch" name="showOnLeaderboard" checked={on} aria-busy={s.busy} onChange={(e) => s.save(e.target.checked)} className="peer absolute inset-0 z-10 cursor-pointer opacity-0" /><span aria-hidden className="h-8 w-14 rounded-full bg-muted-foreground/45 transition-colors peer-checked:bg-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring" /><span aria-hidden className="absolute left-1 grid size-6 place-items-center rounded-full bg-white text-[#16211c] shadow transition-transform duration-200 peer-checked:translate-x-6">{s.busy && <Loader2 className="size-4 animate-spin" />}</span></span></label>
    <p className="mt-5 text-sm text-muted-foreground">{tr("What classmates see")}</p>
    <div className={cn("mt-2 flex items-center gap-3 rounded-xl border-2 p-3 transition-opacity", !on && "border-dashed")}>{on ? <><span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-[#1f6b4f] font-display text-lg font-semibold text-white">{name.trim().charAt(0).toUpperCase()}</span><span className="min-w-0 flex-1 truncate font-medium">{name}</span><span className="font-semibold tabular-nums">{tr("{xp} XP", { xp })}</span></> : <><span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-muted-foreground"><EyeOff className="size-5" /></span><span className="text-muted-foreground">{tr("You are not on their list. You still see your own place.")}</span></>}</div></div>;
}
/** A small picture of the app. Colours are fixed, because each picture shows its own theme. */
function Mini({ dark, half }: { dark: boolean; half?: boolean }) {
  const c = dark ? { bg: "#0f1512", card: "#202a25", line: "#4a5a52" } : { bg: "#f4f6f4", card: "#ffffff", line: "#c3cec7" };
  return <svg aria-hidden viewBox="0 0 160 90" preserveAspectRatio="xMidYMin slice" className={cn("h-24 w-full", half && "absolute inset-0 [clip-path:polygon(100%_0,100%_100%,0_100%)]")}><rect width="160" height="90" fill={c.bg} /><rect width="34" height="90" fill="#12382b" /><rect x="6" y="12" width="22" height="7" rx="3" fill="#ffc83d" />{[27, 38, 49].map((y) => <rect key={y} x="6" y={y} width="22" height="5" rx="2.5" fill="#fff" opacity=".35" />)}<rect x="44" y="12" width="106" height="32" rx="5" fill={c.card} /><rect x="52" y="20" width="46" height="6" rx="3" fill={c.line} /><rect x="52" y="31" width="26" height="7" rx="3" fill="#ffc83d" />{[44, 81, 118].map((x) => <rect key={x} x={x} y="52" width="32" height="26" rx="5" fill={c.card} />)}</svg>;
}
export function ThemeCards() {
  const tr = useTr();
  const { theme, setTheme } = useTheme(), [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return <fieldset><legend className="sr-only">{tr("Appearance")}</legend><div className="grid gap-4 sm:grid-cols-3">{([["light", "Light"], ["dark", "Dark"], ["system", "Device"]] as const).map(([k, label]) => <Choice key={k} name="theme" value={k} label={tr(label)} checked={ready && theme === k} onPick={() => setTheme(k)}><span className="relative block h-24"><Mini dark={k === "dark"} />{k === "system" && <Mini dark half />}</span></Choice>)}</div></fieldset>;
}
