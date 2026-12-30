import Link from "@/components/ui/link";
import type { ReactNode } from "react";
import { getUser, homeFor } from "@/lib/server/session";
import { Button } from "@/components/ui";
import { Brand } from "./brand";
import { PublicNav } from "./public-nav";
import { LanguageSwitch } from "./language-switch";
import { ThemeToggle } from "./theme-toggle";
import { getTr } from "@/lib/i18n/server";
const LINKS = [["/missions", "Missions"], ["/workspace", "Draw"], ["/code", "Code"], ["/features", "Features"], ["/how-it-works", "How it works"], ["/learning-paths", "Learning paths"], ["/about", "About"]];
export async function PublicShell({ children }: { children: ReactNode }) {
  const tr = await getTr();
  const u = await getUser();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b bg-card"><div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-1 gap-y-2 px-3 sm:px-5 sm:gap-x-6 py-3"><Brand />
        <PublicNav links={LINKS.map(([h, l]) => [h, tr(l)])} />
        <div className="ml-auto flex items-center gap-0 sm:gap-2"><LanguageSwitch /><ThemeToggle />{u ? <Button asChild size="sm"><Link href={homeFor(u.role)}>{tr("Open CodeFlow")}</Link></Button> : <><Button asChild size="sm" variant="ghost"><Link href="/login">{tr("Log in")}</Link></Button><Button asChild size="sm"><Link href="/register">{tr("Create account")}</Link></Button></>}</div></div></header>
      <main className="flex-1">{children}</main>
      <footer className="border-t"><div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-4 px-5 py-8 text-sm text-muted-foreground"><p>{tr("CodeFlow. Think. Draw. Code. Execute.")}</p><nav aria-label={tr("Footer")} className="flex flex-wrap gap-x-4 gap-y-2">{LINKS.map(([h, l]) => <Link key={h} href={h} className="hover:text-foreground">{tr(l)}</Link>)}</nav></div></footer>
    </div>
  );
}
