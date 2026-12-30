"use client";
import { z } from "zod";
import { projectSchema } from "@/lib/validation/project";

const KEY = "codeflow_projects", schema = projectSchema.extend({ id: z.string(), updatedAt: z.string() });
export type BrowserProject = z.infer<typeof schema>;
const stored = (): unknown[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
const idOf = (x: unknown) => (x as { id?: unknown } | null)?.id;
function write(all: unknown[]) {
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { throw new Error("This browser has no room for the project or does not allow saving. Export it as a file instead."); }
}
/** Projects a visitor saved in this browser, newest first. The browser data is checked, because anything can be in there. */
export const browserProjects = (): BrowserProject[] => stored().flatMap((x) => { const r = schema.safeParse(x); return r.success ? [r.data] : []; }).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
export function saveBrowserProject(body: unknown, id: string | null): { id: string } {
  const r = projectSchema.safeParse(body);
  if (!r.success) throw new Error(r.error.issues[0]?.message ?? "The project could not be saved.");
  // Not crypto.randomUUID: it is missing on plain http addresses, such as a school server without a certificate.
  const p: BrowserProject = { ...r.data, id: id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`, updatedAt: new Date().toISOString() };
  write([p, ...stored().filter((x) => idOf(x) !== p.id)]);
  return { id: p.id };
}
export const removeBrowserProject = (id: string) => write(stored().filter((x) => idOf(x) !== id));
