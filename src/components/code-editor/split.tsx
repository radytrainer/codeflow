"use client";
import { type KeyboardEvent, type PointerEvent, type RefObject, useEffect, useRef } from "react";
import { cn } from "@/lib/utilities/cn";
/**
 * A border that can be dragged, or moved with the arrow keys. It writes a CSS variable (percent) on `area`, so the editors
 * are resized without rendering the page. The size is remembered in this browser. A double click restores it.
 */
export function Split({ area, name, label, initial, min, max, vertical, className }: { area: RefObject<HTMLDivElement | null>; name: string; label: string; initial: number; min: number; max: number; vertical?: boolean; className?: string }) {
  const bar = useRef<HTMLDivElement>(null), size = useRef(initial), key = `codeflow_split_${name}`;
  const set = (v: number, keep = true) => {
    size.current = Math.min(max, Math.max(min, v));
    area.current?.style.setProperty(`--${name}`, `${size.current}%`); bar.current?.setAttribute("aria-valuenow", String(Math.round(size.current)));
    if (keep) try { localStorage.setItem(key, String(size.current)); } catch { /* storage is blocked */ }
  };
  const load = useRef(() => { let v = NaN; try { v = parseFloat(localStorage.getItem(key) ?? ""); } catch { /* storage is blocked */ } if (v) set(v, false); });
  useEffect(() => load.current(), []);
  const move = (e: PointerEvent) => {
    if (!bar.current?.hasPointerCapture(e.pointerId)) return;
    const b = area.current!.getBoundingClientRect();
    set(vertical ? ((e.clientX - b.left) / b.width) * 100 : ((b.bottom - e.clientY) / b.height) * 100, false);
  };
  const keys = (e: KeyboardEvent) => {
    const d = vertical ? { ArrowLeft: -3, ArrowRight: 3 }[e.key] : { ArrowUp: 3, ArrowDown: -3 }[e.key];
    if (d) { e.preventDefault(); set(size.current + d); }
  };
  return <div ref={bar} role="separator" tabIndex={0} aria-label={label} aria-orientation={vertical ? "vertical" : "horizontal"} aria-valuemin={min} aria-valuemax={max} aria-valuenow={initial}
    onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={move} onPointerUp={() => set(size.current)} onDoubleClick={() => set(initial)} onKeyDown={keys}
    className={cn("absolute z-10 hidden touch-none transition-colors hover:bg-primary/50 focus-visible:bg-primary/50 active:bg-primary md:block", vertical ? "inset-y-0 -left-1 w-2 cursor-col-resize" : "inset-x-0 -top-1 h-2 cursor-row-resize", className)} />;
}
