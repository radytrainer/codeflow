import { ProjectWorkspace } from "@/components/mission/project-workspace";
import { getTemplates } from "@/features/projects/templates";
import { teacherPage } from "@/lib/server/session";
export const metadata = { title: "Code workspace" };
export default async function Page() {
  await teacherPage();
  return <ProjectWorkspace kind="code" tutor={false} templates={await getTemplates()} />;
}
