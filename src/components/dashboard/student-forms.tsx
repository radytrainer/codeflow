"use client";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button, Field, Input, Notice, Select, Textarea } from "@/components/ui";
import { useSubmit } from "@/components/ui/action";
import { Password } from "@/components/ui/password";
import { api } from "@/lib/client";
import { useTr } from "#tr";
export function JoinClass() {
  const tr = useTr();
  const s = useSubmit();
  return <form className="max-w-sm space-y-3" onSubmit={(e) => { e.preventDefault(); const f = e.currentTarget, code = String(new FormData(f).get("code")); void s.submit(async () => { const r = await api<{ name: string }>("/api/student/classes", "POST", { code }); toast.success(tr("You joined {name}.", { name: r.name })); f.reset(); s.router.refresh(); }); }}><Field label={tr("Class code")} help={tr("Your teacher can give you this code.")}><Input name="code" required minLength={4} maxLength={12} autoComplete="off" className="font-mono uppercase" /></Field>{s.error && <Notice tone="danger">{s.error}</Notice>}<Button type="submit" variant="outline" loading={s.busy}>{tr("Join class")}</Button></form>;
}
export function AccountForm({ initial, fields }: { initial: { name: string; bio?: string; department?: string }; fields: ("name" | "bio" | "department")[] }) {
  const tr = useTr();
  const s = useSubmit(), has = (f: (typeof fields)[number]) => fields.includes(f);
  return <form className="max-w-lg space-y-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? ""); void s.submit(async () => {
    await api("/api/account", "PATCH", { ...(has("name") ? { name: get("name") } : {}), ...(has("bio") ? { bio: get("bio") } : {}), ...(has("department") ? { department: get("department") } : {}) });
    toast.success(tr("Changes saved.")); s.router.refresh(); }); }}>
    {has("name") && <Field label={tr("Name")}><Input name="name" required minLength={2} maxLength={80} defaultValue={initial.name} /></Field>}{has("department") && <Field label={tr("Department")}><Input name="department" maxLength={100} defaultValue={initial.department} /></Field>}{has("bio") && <Field label={tr("About you")}><Textarea name="bio" maxLength={500} defaultValue={initial.bio} /></Field>}
    {s.error && <Notice tone="danger">{s.error}</Notice>}<Button type="submit" loading={s.busy}>{tr("Save changes")}</Button></form>;
}
export function PasswordForm({ local }: { local: boolean }) {
  const tr = useTr();
  const s = useSubmit(), [round, setRound] = useState(0);
  if (!local) return <p className="text-sm text-muted-foreground">{tr("Use the password reset link on the login page to change your password.")}</p>;
  return <form key={round} className="max-w-sm space-y-4" onSubmit={(e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.currentTarget)); void s.submit(async () => { await api("/api/account", "PUT", v); setRound((n) => n + 1); toast.success(tr("Password changed. Other devices were signed out.")); }); }}><Password label={tr("Current password")} name="current" /><Password label={tr("New password")} fresh />{s.error && <Notice tone="danger">{s.error}</Notice>}<Button type="submit" variant="outline" loading={s.busy}>{tr("Change password")}</Button></form>;
}
export function ThemeSelect() {
  const tr = useTr();
  const { theme, setTheme } = useTheme(), [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  return <Field label={tr("Appearance")} className="max-w-xs"><Select value={ready ? theme : "system"} onChange={(e) => setTheme(e.target.value)}><option value="system">{tr("Same as my device")}</option><option value="light">{tr("Light")}</option><option value="dark">{tr("Dark")}</option></Select></Field>;
}
