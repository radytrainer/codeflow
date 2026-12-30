import { ProjectWorkspace } from "@/components/mission/project-workspace";
import { getTemplates } from "@/features/projects/templates";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
import { pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Flowchart workspace");
export default async function Page() {
  const u = await requirePage("STUDENT"), [templates, p] = await Promise.all([getTemplates(), db.studentProfile.findUnique({ where: { userId: u.id } })]);
  return <ProjectWorkspace kind="flow" preferred={p?.preferredLanguage === "JAVASCRIPT" ? "javascript" : "python"} templates={templates} />;
}
