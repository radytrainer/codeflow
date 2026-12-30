"use client";
import { BarChart3, BookOpen, Bug, ChevronLeft, ClipboardList, Code2, FileText, Flag, GraduationCap, Layers, LayoutDashboard, LogOut, Menu, Medal, Settings, Shapes, Target, Trophy, User, Users, Workflow } from "lucide-react";
import { usePathname } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { Dialog } from "radix-ui";
import { Button } from "@/components/ui";
import { api } from "@/lib/client";
import { cn } from "@/lib/utilities/cn";
import { Brand } from "./brand";
import { type NavGroup, type Player, PlayerCard, SideNav } from "./side-nav";
import { LanguageSwitch } from "./language-switch";
import { ThemeToggle } from "./theme-toggle";
import { useTr } from "#tr";

const NAV: Record<"STUDENT" | "TEACHER" | "ADMIN", NavGroup[]> = {
  STUDENT: [
    { title: "Learn", items: [["/student", "Dashboard", LayoutDashboard], ["/student/learn", "Learning path", GraduationCap], ["/student/missions", "Missions", Target], ["/student/challenges", "Challenges", Flag], ["/student/assignments", "Assignments", ClipboardList]] },
    { title: "Practise", items: [["/student/modes", "Learning modes", Shapes], ["/student/workspace", "Flowchart workspace", Workflow], ["/student/code", "Code workspace", Code2]] },
    { title: "Progress", items: [["/student/progress", "My progress", BarChart3], ["/student/achievements", "Achievements", Medal], ["/student/leaderboard", "Leaderboard", Trophy]] },
    { title: "Account", items: [["/student/profile", "Profile", User], ["/student/settings", "Settings", Settings]] },
  ],
  TEACHER: [
    { title: "Teach", items: [["/teacher", "Dashboard", LayoutDashboard], ["/teacher/classes", "Classes", Users], ["/teacher/students", "Students", GraduationCap], ["/teacher/assignments", "Assignments", ClipboardList], ["/teacher/submissions", "Submissions", Bug]] },
    { title: "Content", items: [["/teacher/levels", "Levels", Layers], ["/teacher/lessons", "Lessons", BookOpen], ["/teacher/missions", "Missions", Target]] },
    { title: "Tools", items: [["/teacher/workspace", "Flowchart workspace", Workflow], ["/teacher/code", "Code workspace", Code2]] },
    { title: "Insight", items: [["/teacher/analytics", "Analytics", BarChart3], ["/teacher/reports", "Reports", FileText]] },
    { title: "Account", items: [["/teacher/settings", "Settings", Settings]] },
  ],
  ADMIN: [
    { title: "Platform", items: [["/admin", "Overview", LayoutDashboard], ["/admin/users", "Users and roles", Users], ["/admin/courses", "Courses", Layers], ["/admin/content", "Content", BookOpen], ["/admin/settings", "System settings", Settings]] },
    { title: "Teaching", items: [["/teacher", "Teacher dashboard", GraduationCap], ["/teacher/classes", "Classes", Users], ["/teacher/submissions", "Submissions", Bug], ["/teacher/missions", "Missions", Target], ["/teacher/reports", "Reports", FileText]] },
    { title: "Tools", items: [["/teacher/workspace", "Flowchart workspace", Workflow], ["/teacher/code", "Code workspace", Code2]] },
  ],
};
export function AppShell({ user, player, small = false, children }: { user: { name: string; role: keyof typeof NAV }; player?: Player; small?: boolean; children: ReactNode }) {
  const tr = useTr();
  const path = usePathname(), [open, setOpen] = useState(false), [rail, setRail] = useState(small);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (user.role !== "STUDENT") return;
    // Reports active learning time. Hidden tabs do not count.
    const beat = () => { if (document.visibilityState === "visible") void fetch("/api/student/heartbeat", { method: "POST" }).catch(() => {}); };
    beat();
    const t = setInterval(beat, 60_000);
    return () => clearInterval(t);
  }, [user.role]);
  // A full page load on purpose: it also removes the pages of this account from memory, which matters on shared computers.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  const logout = async () => { await api("/api/auth/logout", "POST", {}).catch(() => {}); window.location.assign("/login"); };
  const resize = () => { const next = !rail; setRail(next); document.cookie = `codeflow_menu=${next ? "small" : "full"}; path=/; max-age=31536000; samesite=lax`; };
  const staff = user.role !== "STUDENT", groups = NAV[user.role], all = groups.flatMap((g) => g.items.map(([h]) => h));
  // Lessons and levels belong to the learning path.
  const place = /^\/student\/(lessons|levels)\//.test(path) ? "/student/learn" : path;
  const active = all.filter((h) => place === h || place.startsWith(`${h}/`)).sort((a, b) => b.length - a.length)[0];
  const menu = (id: string, narrow: boolean) => <>
    <PlayerCard name={user.name} role={user.role} player={player} narrow={narrow} />
    <SideNav id={id} groups={groups} active={active} narrow={narrow} />
    <div className={cn("flex shrink-0 items-center gap-1 border-t border-border p-3", narrow ? "flex-col" : "justify-between")}>
      <Button variant="ghost" size={narrow ? "icon" : "sm"} aria-label={tr("Log out")} title={narrow ? tr("Log out") : undefined} onClick={logout}><LogOut />{!narrow && tr("Log out")}</Button><span className={cn("flex items-center", narrow && "flex-col gap-1")}>{!staff && <LanguageSwitch short={narrow} />}<ThemeToggle /></span>
    </div>
  </>;
  return (
    <div className="flex min-h-dvh" lang={staff ? "en" : undefined}>
      <a href="#content" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3">{tr("Skip to content")}</a>
      <aside className={cn("side sticky top-0 z-30 hidden h-dvh shrink-0 flex-col transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:flex", rail ? "w-[76px]" : "w-64")}>
        <div className="flex h-16 shrink-0 items-center overflow-hidden px-[18px]"><Brand href={all[0]} short={rail} /></div>
        <button type="button" onClick={resize} aria-label={rail ? tr("Make the menu wider") : tr("Make the menu smaller")} aria-expanded={!rail} className="absolute -right-3.5 top-[18px] grid size-7 place-items-center rounded-full border-2 border-background bg-[#ffc83d] text-[#2b1d00] transition-transform duration-200 hover:scale-110 active:scale-95"><ChevronLeft className={cn("size-4 transition-transform duration-300", rail && "rotate-180")} /></button>
        {menu("wide", rail)}
      </aside>
      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-30 flex items-center gap-2 border-b bg-card px-3 py-2 lg:hidden">
          <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Trigger asChild><Button variant="ghost" size="icon" aria-label={tr("Open menu")}><Menu /></Button></Dialog.Trigger>
            <Dialog.Portal><Dialog.Overlay className="drawer-shade fixed inset-0 z-40 bg-black/50" /><Dialog.Content aria-describedby={undefined} className="side drawer fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col pt-4"><Dialog.Title className="sr-only">{tr("Menu")}</Dialog.Title>{menu("drawer", false)}</Dialog.Content></Dialog.Portal></Dialog.Root>
          <Brand href={all[0]} />
        </div>
        <main id="content" className="mx-auto w-full max-w-[1760px] p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
