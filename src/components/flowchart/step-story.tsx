"use client";
import { useStore } from "@xyflow/react";
import { ArrowRight } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { type Flowchart, NODE_W, nodeHeight } from "@/engine/flowchart/types";
import type { Story } from "@/engine/learning/narrate";
import { cn } from "@/lib/utilities/cn";
import { useTr } from "#tr";

/** The memory of the program as a row of boxes. A box lights up when its value changes. */
export function VariableBar({ story }: { story: Story }) {
  const tr = useTr();
  return (
    <div data-testid="variable-bar" className="flex min-h-14 shrink-0 items-center gap-2 overflow-x-auto border-b bg-card px-3 py-2">
      <span className="shrink-0 text-xs font-medium text-muted-foreground">{story.scope === "main" ? tr("Variables") : tr("Inside {scope}", { scope: story.scope })}</span>
      {!story.vars.length && <span className="text-sm text-muted-foreground">{tr("None yet")}</span>}
      {story.vars.map((v) => (
        <span key={`${v.name}${v.changed ? story.step : ""}`} data-variable={v.name} data-changed={v.changed} className={cn("flex shrink-0 items-stretch overflow-hidden rounded-lg border-2 font-mono text-sm", v.changed && "var-changed border-[#ffc83d]")}>
          <span className={cn("px-2 py-1 font-semibold", v.changed ? "bg-[#ffc83d] text-[#2b1d00]" : "bg-muted")}>{v.name}</span>
          <span className="flex max-w-60 items-center gap-1.5 px-2 py-1">{v.old !== undefined && <><s className="truncate text-muted-foreground">{v.old}</s><ArrowRight aria-label={tr("changed to")} className="size-3.5 shrink-0" /></>}<span className="truncate font-semibold">{v.value}</span></span>
        </span>
      ))}
    </div>
  );
}
const GAP = 16, WIDTH = 288, EDGE = 8;
/** Explains the current step beside its block, on the side where the program does not continue. Without room at the sides it goes below or above. */
export function StepPopup({ story, chart, handle }: { story: Story; chart: Flowchart; handle?: string }) {
  const tr = useTr();
  const [x, y, zoom] = useStore((s) => s.transform), width = useStore((s) => s.width), height = useStore((s) => s.height);
  const box = useRef<HTMLDivElement>(null), tip = useRef<HTMLSpanElement>(null), n = chart.nodes.find((k) => k.id === story.nodeId);
  useLayoutEffect(() => {
    const el = box.current, t = tip.current;
    if (!el || !t || !n) return;
    const left = n.position.x * zoom + x, right = left + NODE_W * zoom, middle = n.position.y * zoom + y + (nodeHeight(n.type) * zoom) / 2;
    const half = (nodeHeight(n.type) * zoom) / 2, roomRight = width - right - GAP - EDGE, roomLeft = left - GAP - EDGE, wantLeft = handle === "false" || handle === "done";
    const onRight = wantLeft ? roomLeft < 190 && roomRight >= 190 : roomRight >= 190 || roomLeft < 190, room = Math.max(onRight ? roomRight : roomLeft, 0), side = room >= 190;
    el.style.width = `${side ? Math.min(WIDTH, room) : width - 2 * EDGE}px`;
    const h = el.offsetHeight, w = el.offsetWidth, below = middle + half + 34, above = middle - half - h - 14;
    const top = side ? Math.max(EDGE, Math.min(height - h - EDGE, middle - h / 2)) : below + h <= height - EDGE ? below : above >= EDGE ? above : height - h - EDGE;
    el.style.left = `${side ? (onRight ? right + GAP : left - GAP - w) : EDGE}px`; el.style.top = `${top}px`;
    t.style.display = side ? "" : "none"; t.style.top = `${Math.max(10, Math.min(h - 22, middle - top - 6))}px`; t.style.left = onRight ? "-7px" : `${w - 9}px`; t.style.rotate = onRight ? "45deg" : "225deg";
  });
  if (!n) return null;
  const changes = story.vars.filter((v) => v.changed && !story.text.includes(v.value));
  return (
    <div ref={box} data-testid="step-popup" role="status" className="pointer-events-none absolute z-10">
      <div key={story.step + story.kind} className={cn("step-pop relative rounded-xl border-2 bg-card p-3 text-sm shadow-lg", story.kind === "error" ? "border-danger" : "border-primary")}>
        <span ref={tip} aria-hidden className={cn("absolute size-3 border-b-2 border-l-2 bg-card", story.kind === "error" ? "border-danger" : "border-primary")} />
        <p className="flex items-start gap-2"><span className="shrink-0 rounded-md bg-accent px-1.5 py-0.5 text-xs font-semibold text-accent-foreground">{tr("Step {step}", { step: story.step })}</span><span className="min-w-0 break-words font-mono font-semibold">{story.kind === "waiting" ? story.title : tr(story.title)}</span></p>
        {(story.working || story.answer) && <p className="mt-2 flex flex-wrap items-center gap-2 rounded-lg bg-muted px-2.5 py-1.5 font-mono"><span className="min-w-0 break-words">{story.working ?? story.title.replace(/^Is |\s\?$/g, "")}</span>{story.answer && <span className={cn("rounded px-1.5 text-xs font-bold leading-5 text-white", story.answer === "TRUE" ? "bg-[#0b6b4b]" : "bg-[#9a4a00]")}>{story.answer}</span>}</p>}
        <p className="mt-2 leading-snug">{tr(story.text)}</p>
        {story.output && <p className="mt-2 line-clamp-4 whitespace-pre-wrap break-words rounded-lg bg-[#0d2a20] px-2.5 py-1.5 font-mono text-white">{story.output}</p>}
        {changes.map((v) => <p key={v.name} className="mt-2 flex items-center gap-2 font-mono"><span className="rounded bg-[#ffc83d] px-1.5 font-semibold text-[#2b1d00]">{v.name}</span>{v.old !== undefined && <><s className="min-w-0 truncate text-muted-foreground">{v.old}</s><ArrowRight aria-label={tr("changed to")} className="size-3.5 shrink-0" /></>}<span className="min-w-0 truncate font-semibold">{v.value}</span></p>)}
      </div>
    </div>
  );
}
