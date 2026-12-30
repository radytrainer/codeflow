import { SystemForm } from "@/components/teacher/forms";
import { Badge, Card, PageHeader } from "@/components/ui";
import { authProvider } from "@/lib/server/env";
import { requirePage } from "@/lib/server/session";
import { getSettings } from "@/lib/server/settings";
export const metadata = { title: "System settings" };
export default async function Settings() {
  await requirePage("ADMIN");
  const s = await getSettings(), ai = !!process.env.AI_API_KEY;
  return <div className="max-w-2xl space-y-4"><PageHeader title="System settings" /><Card><SystemForm initial={s} /></Card><Card><h2 className="font-semibold">Configured on the server</h2><p className="mb-3 text-sm text-muted-foreground">These values come from environment variables.</p><dl className="space-y-2 text-sm"><div className="flex justify-between"><dt>Sign-in</dt><dd><Badge>{authProvider() === "firebase" ? "Firebase Authentication" : "Local accounts"}</Badge></dd></div><div className="flex justify-between"><dt>AI provider key</dt><dd><Badge tone={ai ? "good" : "neutral"}>{ai ? "Configured" : "Not configured, built-in tutor in use"}</Badge></dd></div></dl></Card></div>;
}
