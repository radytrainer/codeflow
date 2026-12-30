"use client";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Button } from "@/components/ui";
import { cn } from "@/lib/utilities/cn";
import { useTr } from "#tr";
/** `labels` holds the translated text. The value stays the original text, because answers are compared with it.
 * Ordering question that works with mouse, touch and keyboard. Steps slide to their new place. */
export function OrderInput({ items, labels, onChange, disabled }: { items: string[]; labels?: Record<string, string>; onChange: (items: string[]) => void; disabled?: boolean }) {
  const tr = useTr();
  const move = (i: number, d: number) => { const n = [...items]; [n[i], n[i + d]] = [n[i + d], n[i]]; onChange(n); };
  return <ol className="space-y-2">{items.map((item, i) => { const t = labels?.[item] ?? item; return <motion.li layout="position" transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }} key={item} className="flex items-center gap-3 rounded-xl border bg-card py-1.5 pl-2 pr-1.5"><span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent font-display font-semibold text-accent-foreground">{i + 1}</span><span className="min-w-0 flex-1">{t}</span>
    <span className="flex shrink-0"><Button size="icon" variant="ghost" className="size-10" aria-label={tr("Move up: {n}", { n: t })} disabled={disabled || i === 0} onClick={() => move(i, -1)}><ArrowUp /></Button><Button size="icon" variant="ghost" className="size-10" aria-label={tr("Move down: {n}", { n: t })} disabled={disabled || i === items.length - 1} onClick={() => move(i, 1)}><ArrowDown /></Button></span></motion.li>; })}</ol>;
}
/** Short answers sit side by side when there is room. */
export const Choice = ({ name, options, labels, value, onChange, disabled }: { name: string; options: string[]; labels?: Record<string, string>; value?: string; onChange: (v: string) => void; disabled?: boolean }) => (
  <div className="@container"><div className={cn("grid gap-2.5", options.every((o) => (labels?.[o] ?? o).length <= 32) && "@lg:grid-cols-2")}>{options.map((o) => <label key={o} className={cn("flex items-center gap-3 rounded-xl border-2 bg-card px-4 py-3 transition-colors has-checked:border-primary has-checked:bg-accent has-checked:text-accent-foreground", disabled ? "not-has-checked:opacity-60" : "cursor-pointer hover:border-primary/60")}><input type="radio" className="size-4 shrink-0 accent-(--primary)" name={name} value={o} checked={value === o} disabled={disabled} onChange={() => onChange(o)} /><span className="min-w-0 whitespace-pre-wrap">{labels?.[o] ?? o}</span></label>)}</div></div>
);
