import { Code2, KeyRound, type LucideIcon, SunMoon, Trophy } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { LanguageCards, LeaderboardSwitch, ThemeCards } from "@/components/dashboard/settings-forms";
import { PasswordForm } from "@/components/dashboard/student-forms";
import { PageHeader } from "@/components/ui";
import { db } from "@/lib/database/client";
import { authProvider } from "@/lib/server/env";
import { requirePage } from "@/lib/server/session";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Settings");
const Panel = ({ icon: Icon, color, title, text, children }: { icon: LucideIcon; color: string; title: string; text: string; children: ReactNode }) => (
  <section style={{ "--w": color } as CSSProperties} className="rounded-2xl border bg-card p-5 sm:p-6"><div className="mb-5 flex items-center gap-4"><span aria-hidden className="grid size-12 shrink-0 place-items-center rounded-xl bg-(--w) text-white"><Icon className="size-6" /></span><div><h2 className="text-xl font-semibold leading-tight">{title}</h2><p className="text-sm text-muted-foreground">{text}</p></div></div>{children}</section>
);
export default async function Settings() {
  const tr = await getTr();
  const u = await requirePage("STUDENT"), p = await db.studentProfile.findUnique({ where: { userId: u.id } }), local = authProvider() === "local";
  return <div className="max-w-6xl"><PageHeader title={tr("Settings")} description={tr("Language, appearance and leaderboard are saved as soon as you choose.")} />
    <div className="grid items-start gap-5 xl:grid-cols-[3fr_2fr]"><div className="grid gap-5">
      <Panel icon={Code2} color="#1d66c9" title={tr("Your language")} text={tr("Comes first in code missions and the code workspace.")}><LanguageCards initial={p?.preferredLanguage === "JAVASCRIPT" ? "JAVASCRIPT" : "PYTHON"} /></Panel>
      <Panel icon={SunMoon} color="#7c3aed" title={tr("Appearance")} text={tr("Only for this browser.")}><ThemeCards /></Panel></div>
      <div className="grid gap-5"><Panel icon={Trophy} color="#a16207" title={tr("Leaderboard")} text={tr("You decide if classmates see you.")}><LeaderboardSwitch initial={p?.showOnLeaderboard ?? true} name={u.name} xp={p?.xp ?? 0} /></Panel>
        <Panel icon={KeyRound} color="#15803d" title={tr("Password")} text={local ? tr("Other devices are signed out when you change it.") : tr("Managed by the sign-in service.")}><PasswordForm local={local} /></Panel></div></div></div>;
}
