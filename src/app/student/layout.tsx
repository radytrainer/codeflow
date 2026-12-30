import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { ImportProgress } from "@/components/guest/import-progress";
import { AppShell } from "@/components/layout/app-shell";
import { playerLevel, visibleStreak } from "@/features/gamification/rules";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
export default async function Layout({ children }: { children: ReactNode }) {
  const u = await requirePage("STUDENT"), small = (await cookies()).get("codeflow_menu")?.value === "small";
  const p = await db.studentProfile.findUnique({ where: { userId: u.id }, select: { xp: true, streak: true, lastActiveDate: true } }), xp = p?.xp ?? 0;
  return <AppShell player={{ xp, ...playerLevel(xp), streak: visibleStreak(p?.lastActiveDate ?? null, p?.streak ?? 0) }} user={{ name: u.name, role: u.role }} small={small}>{children}<ImportProgress name={u.name} /></AppShell>;
}
