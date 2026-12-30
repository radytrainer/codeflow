"use client";
import { Search } from "lucide-react";
import { useState } from "react";
import { NODE_LABELS, NODE_TYPES, type FlowNodeType } from "@/engine/flowchart/types";
import { Input } from "@/components/ui";
import { BLOCKS } from "./block-meta";
import { useTr } from "#tr";
const GROUPS = ["Basics", "Decisions", "Loops", "Data", "Functions"];
export function Toolbox({ onAdd }: { onAdd: (t: FlowNodeType) => void }) {
  const tr = useTr();
  const [q, setQ] = useState("");
  const found = NODE_TYPES.filter((t) => `${NODE_LABELS[t]} ${BLOCKS[t].help} ${tr(NODE_LABELS[t])} ${tr(BLOCKS[t].help)}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="flex h-full flex-col">
      <div className="relative p-3"><Search className="absolute left-6 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input aria-label={tr("Search blocks")} placeholder={tr("Search blocks")} className="h-9 pl-9" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="flex-1 space-y-4 overflow-y-auto px-3 pb-3">
        {GROUPS.map((g) => { const items = found.filter((t) => BLOCKS[t].group === g); return items.length > 0 && (
          <div key={g}><h3 className="mb-1.5 text-xs font-semibold text-muted-foreground">{tr(g)}</h3><div className="space-y-1">
            {items.map((t) => { const { icon: Icon, color, help } = BLOCKS[t]; return (
              <button key={t} type="button" draggable data-block={t} onDragStart={(e) => { e.dataTransfer.setData("application/codeflow", t); e.dataTransfer.effectAllowed = "copy"; }} onClick={() => onAdd(t)}
                className="flex w-full cursor-grab items-center gap-2.5 rounded-lg border bg-card px-2.5 py-2 text-left hover:bg-muted active:cursor-grabbing">
                <span className="grid size-7 shrink-0 place-items-center rounded-md" style={{ color: `var(${color})`, background: `color-mix(in srgb, var(${color}) 13%, transparent)` }}><Icon className="size-4" /></span>
                <span className="min-w-0"><span className="block text-sm font-medium leading-tight">{tr(NODE_LABELS[t])}</span><span className="block truncate text-xs text-muted-foreground">{tr(help)}</span></span>
              </button>); })}
          </div></div>); })}
        {!found.length && <p className="text-sm text-muted-foreground">{tr("No block matches this search.")}</p>}
      </div>
      <p className="border-t p-3 text-xs text-muted-foreground">{tr("Click to insert after the selected block or line, or drag onto the canvas.")}</p>
    </div>
  );
}
