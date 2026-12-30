"use client";
import { type ReactNode, useEffect, useRef } from "react";
import { Button, Input } from "@/components/ui";
import { useTr } from "#tr";
export interface ConsoleLine { kind: "output" | "input" | "error" | "info"; text: string }
export function ConsolePanel({ lines, request, onAnswer, empty }: { lines: ConsoleLine[]; request?: string | null; onAnswer?: (v: string) => void; empty?: ReactNode }) {
  const tr = useTr();
  const end = useRef<HTMLDivElement>(null), field = useRef<HTMLInputElement>(null);
  useEffect(() => { const p = end.current?.parentElement; if (p) p.scrollTop = p.scrollHeight; }, [lines, request]);
  useEffect(() => { if (request != null) field.current?.focus({ preventScroll: true }); }, [request, lines.length]);
  return (
    <div className="h-full overflow-y-auto p-3 font-mono text-sm" role="log" aria-label={tr("Console")} data-testid="console">
      {!lines.length && request == null && <p className="font-sans text-muted-foreground">{empty ?? tr("Output appears here when you run the program.")}</p>}
      {lines.map((l, i) => <div key={i} className={`whitespace-pre-wrap break-words ${{ output: "", input: "text-[var(--node-io)]", error: "text-danger", info: "text-muted-foreground" }[l.kind]}`}>{l.kind === "input" ? "› " : ""}{(l.kind === "error" ? tr(l.text) : l.text) || "\u00a0"}</div>)}
      {request != null && (
        <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); e.currentTarget.reset(); onAnswer?.(String(f.get("value") ?? "")); }}>
          <label htmlFor="program-input" className="font-sans text-muted-foreground">{request || tr("Program input")}</label>
          <Input id="program-input" ref={field} name="value" className="h-9 w-40 font-mono" autoComplete="off" /><Button type="submit" size="sm">{tr("Enter")}</Button>
        </form>
      )}
      <div ref={end} />
    </div>
  );
}
