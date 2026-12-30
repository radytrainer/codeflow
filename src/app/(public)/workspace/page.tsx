import { redirect } from "next/navigation";
import { ProjectWorkspace } from "@/components/mission/project-workspace";
import { getTemplates } from "@/features/projects/templates";
import { getUser } from "@/lib/server/session";
import { pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Flowchart workspace");
/** Open to everyone. People with an account go to the page that saves in their account. */
export default async function Page() {
  const u = await getUser();
  if (u) redirect(u.role === "STUDENT" ? "/student/workspace" : "/teacher/workspace");
  return <div className="mx-auto max-w-[1760px] p-3 sm:px-5"><ProjectWorkspace kind="flow" guest tutor={false} templates={await getTemplates()} /></div>;
}
