"use client";
import { useSyncExternalStore } from "react";
import type { Flowchart } from "@/engine/flowchart/types";
import type { SubmitResult } from "@/features/submissions/service";

export type GuestWork = { language: "FLOWCHART" | "PYTHON" | "JAVASCRIPT"; flowchart: Flowchart | null; source: string; answers: Record<string, string> };
export interface GuestMission { draft?: GuestWork; passedWork?: GuestWork; hints: string[]; attempts: number; passed: boolean; best: number; clean: boolean; assisted: boolean; explanation: string; solution: SubmitResult["solution"] }
export interface GuestProgress { lessons: Record<string, Record<string, string>>; missions: Record<string, GuestMission> }
const KEY = "codeflow_guest", EMPTY: GuestProgress = { lessons: {}, missions: {} };
const listeners = new Set<() => void>();
let raw: string | null = null, value = EMPTY;

/** Progress of a visitor. It stays in this browser until the visitor logs in and adds it to an account. */
export function guestProgress(): GuestProgress {
  let now: string | null = null;
  try { now = localStorage.getItem(KEY); } catch { /* storage is blocked: progress lasts until the page closes */ return value; }
  if (now !== raw) {
    raw = now;
    try { const v = JSON.parse(now ?? "null"); value = v?.lessons && v?.missions ? v : EMPTY; } catch { value = EMPTY; }
  }
  return value;
}
function write(next: GuestProgress | null) {
  value = next ?? EMPTY;
  try { raw = next && JSON.stringify(next); if (raw) localStorage.setItem(KEY, raw); else localStorage.removeItem(KEY); } catch { raw = null; }
  listeners.forEach((f) => f());
}
export const clearGuest = () => write(null);
export function saveGuestLesson(id: string, answers: Record<string, string>) { const g = guestProgress(); write({ ...g, lessons: { ...g.lessons, [id]: answers } }); }
export function saveGuestMission(id: string, change: (m: GuestMission) => Partial<GuestMission>) {
  const g = guestProgress(), m = g.missions[id] ?? { hints: [], attempts: 0, passed: false, best: 0, clean: false, assisted: false, explanation: "", solution: null };
  write({ ...g, missions: { ...g.missions, [id]: { ...m, ...change(m) } } });
}
const subscribe = (f: () => void) => { listeners.add(f); window.addEventListener("storage", f); return () => { listeners.delete(f); window.removeEventListener("storage", f); }; };
export const useGuest = () => useSyncExternalStore(subscribe, guestProgress, () => EMPTY);
/** False on the server and during hydration. */
export const useMounted = () => useSyncExternalStore(subscribe, () => true, () => false);
