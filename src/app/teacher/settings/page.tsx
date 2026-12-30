import { AccountForm, PasswordForm, ThemeSelect } from "@/components/dashboard/student-forms";
import { Card, PageHeader } from "@/components/ui";
import { db } from "@/lib/database/client";
import { authProvider } from "@/lib/server/env";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Settings" };
export default async function Settings() {
  const u = await teacherPage(), p = await db.teacherProfile.findUnique({ where: { userId: u.id } });
  return <div className="max-w-2xl space-y-4"><PageHeader title="Settings" description={u.email} /><Card><h2 className="mb-4 font-semibold">Profile</h2><AccountForm initial={{ name: u.name, bio: p?.bio, department: p?.department }} fields={u.role === "TEACHER" ? ["name", "department", "bio"] : ["name"]} /></Card><Card><h2 className="mb-4 font-semibold">Appearance</h2><ThemeSelect /></Card><Card><h2 className="mb-4 font-semibold">Password</h2><PasswordForm local={authProvider() === "local"} /></Card></div>;
}
