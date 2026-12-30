import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { AppShell } from "@/components/layout/app-shell";
import { requirePage } from "@/lib/server/session";
export default async function Layout({ children }: { children: ReactNode }) {
  const u = await requirePage("TEACHER", "ADMIN"), small = (await cookies()).get("codeflow_menu")?.value === "small";
  return <AppShell user={{ name: u.name, role: u.role }} small={small}>{children}</AppShell>;
}
