"use client";
import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/lib/utilities/cn";
import { Input } from ".";
import { useTr } from "#tr";
/**
 * Password field with a button to show it. `fresh` is for choosing a new password and adds a length meter.
 * The button is outside the label, so a click on it does not move the focus into the field. The field keeps its own text: a password filled in by the browser before React starts must not be cleared.
 */
export function Password({ label, name = "password", fresh, onChange }: { label: string; name?: string; fresh?: boolean; onChange?: (v: string) => void }) {
  const tr = useTr();
  const id = useId(), [show, setShow] = useState(false), [size, setSize] = useState(0), n = Math.min(8, size);
  return <div><label htmlFor={id} className="mb-1.5 block text-sm font-medium">{label}</label>
    <div className="relative"><Input id={id} name={name} type={show ? "text" : "password"} autoComplete={fresh ? "new-password" : "current-password"} minLength={fresh ? 8 : undefined} required onChange={(e) => { setSize(e.target.value.length); onChange?.(e.target.value); }} aria-describedby={fresh ? `${id}-help` : undefined} className="h-12 pr-12 text-base" />
      <button type="button" aria-label={show ? tr("Hide the characters") : tr("Show the characters")} aria-pressed={show} onClick={() => setShow(!show)} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-lg text-muted-foreground hover:text-foreground">{show ? <EyeOff className="size-5" /> : <Eye className="size-5" />}</button></div>
    {fresh && <><div aria-hidden className="mt-2 flex gap-1">{Array.from({ length: 8 }, (_, i) => <span key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors duration-200", i < n ? (n === 8 ? "bg-good" : "bg-[#ffc83d]") : "bg-muted")} />)}</div><p id={`${id}-help`} className="mt-1.5 text-xs text-muted-foreground">{tr("At least 8 characters.")}</p></>}</div>;
}
