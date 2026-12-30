"use client";
import { browserTr } from "./i18n/provider";
/** JSON request to our own API. Throws an Error with a message that can be shown to the user. */
export async function api<T = { ok: true }>(path: string, method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE" = "GET", body?: unknown): Promise<T> {
  let r: Response;
  try { r = await fetch(path, { method, headers: body === undefined ? {} : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }); }
  catch { throw new Error(browserTr("No connection to the server. Check your internet connection and try again.")); }
  const data = await r.json().catch(() => null);
  if (!r.ok) throw new Error(browserTr(data?.error ?? "Something went wrong. Please try again."));
  return data as T;
}
export const messageOf = (e: unknown) => (e instanceof Error ? browserTr(e.message) : browserTr("Something went wrong."));
export function download(name: string, content: string, type = "text/plain") {
  const a = document.createElement("a");
  a.href = type === "url" ? content : URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
  if (type !== "url") setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
