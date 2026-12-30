import { ProjectWorkspace } from "@/components/mission/project-workspace";
import { getTemplates } from "@/features/projects/templates";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Flowchart workspace" };
export default async function Page() {
  await teacherPage();
  return <ProjectWorkspace kind="flow" tutor={false} templates={await getTemplates()} />;
}
