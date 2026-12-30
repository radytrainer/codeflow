import "server-only";
import { db } from "@/lib/database/client";
export interface Settings { unlockThreshold: number; registrationOpen: boolean; aiTutorEnabled: boolean }
const DEFAULTS: Settings = { unlockThreshold: 60, registrationOpen: true, aiTutorEnabled: true };
export async function getSettings(): Promise<Settings> {
  const rows = await db.systemSetting.findMany();
  return { ...DEFAULTS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
}
