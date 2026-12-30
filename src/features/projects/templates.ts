import "server-only";
import type { Template } from "@/components/mission/project-workspace";
import { getContentTr } from "@/lib/i18n/server";
import { db } from "@/lib/database/client";
/** Example programs offered in both workspaces. They are public. */
export async function getTemplates(): Promise<Template[]> {
  const t = await getContentTr();
  const rows = (await db.flowchartTemplate.findMany({ orderBy: { title: "asc" }, select: { id: true, title: true, description: true, flowchart: true, python: true, javascript: true } })) as unknown as Template[];
  return rows.map((x) => ({ ...x, title: t(x.title), description: t(x.description) }));
}
