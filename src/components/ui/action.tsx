"use client";
import { useRouter } from "next/navigation";
import { type ComponentProps, useState } from "react";
import { toast } from "sonner";
import { api, messageOf } from "@/lib/client";
import { Button, Confirm } from ".";
/** Button that calls one API endpoint, optionally after confirmation, and refreshes the page. */
export function ActionButton({ path, method, body, done, confirm, redirect, ...p }: Omit<ComponentProps<typeof Button>, "onClick"> & { path: string; method: "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown; done: string; confirm?: { title: string; description: string; action: string }; redirect?: string }) {
  const [busy, setBusy] = useState(false), [ask, setAsk] = useState(false), router = useRouter();
  const go = async () => {
    setBusy(true);
    try { await api(path, method, body); toast.success(done); if (redirect) router.push(redirect); else router.refresh(); } catch (e) { toast.error(messageOf(e)); }
    setBusy(false);
  };
  return <><Button loading={busy} onClick={() => (confirm ? setAsk(true) : void go())} {...p} />{confirm && <Confirm open={ask} onOpenChange={setAsk} {...confirm} onConfirm={go} />}</>;
}
/** Shared submit state for forms. */
export function useSubmit() {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), router = useRouter();
  return { busy, error, router, submit: async (fn: () => Promise<void>) => { setBusy(true); setError(""); try { await fn(); } catch (e) { setError(messageOf(e)); } setBusy(false); } };
}
