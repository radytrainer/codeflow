"use client";
import "@xyflow/react/dist/style.css";
import {
  Background, BackgroundVariant, BaseEdge, type Connection, Controls, type Edge, type EdgeChange, EdgeLabelRenderer, type EdgeProps, getNodesBounds, getSmoothStepPath, Handle, MarkerType,
  MiniMap, type Node, type NodeChange, type NodeProps, Position, ReactFlow, ReactFlowProvider, useReactFlow, useStore, useStoreApi,
} from "@xyflow/react";
import { useTheme } from "next-themes";
import { type DragEvent, memo, useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { connectionProblem, type Flowchart, type FlowData, type FlowNodeType, HAS_INPUT, NODE_LABELS, NODE_W, nodeHeight, NODE_TYPES, OUTPUTS } from "@/engine/flowchart/types";
import type { Story } from "@/engine/learning/narrate";
import type { FlowDocument } from "@/hooks/use-flow-document";
import { cn } from "@/lib/utilities/cn";
import { Shape } from "./shape";
import { StepPopup, VariableBar } from "./step-story";
import { BLOCKS, blockLabel } from "./block-meta";
import { useTr } from "#tr";

type BlockNode = Node<{ block: FlowData; issue?: string; warning?: boolean; active?: boolean; failed?: boolean }, FlowNodeType>;
type FlowLine = Edge<{ lane?: number; backX?: number; backY?: number; active?: boolean }>;

const PORT: Record<string, { position: Position; name: string }> = {
  out: { position: Position.Bottom, name: "Next" }, body: { position: Position.Bottom, name: "BODY" }, done: { position: Position.Right, name: "DONE" },
  true: { position: Position.Left, name: "TRUE" }, false: { position: Position.Right, name: "FALSE" },
};
const Block = memo(function Block({ type, data, selected }: NodeProps<BlockNode>) {
  const tr = useTr();
  const meta = BLOCKS[type], h = nodeHeight(type), color = data.failed || (data.issue && !data.warning) ? "var(--danger)" : `var(${meta.color})`;
  const text = blockLabel(type, data.block, tr), Icon = meta.icon, short = h === 48;
  return (
    <div className={cn("relative transition-[filter]", data.active && "drop-shadow-[0_0_10px_var(--c)]")} style={{ width: NODE_W, height: h, "--c": color } as React.CSSProperties}
      aria-label={`${tr(NODE_LABELS[type])}: ${text}${data.issue ? `. ${tr("Problem")}: ${tr(data.issue)}` : ""}`} title={data.issue ? tr(data.issue) : text}>
      <svg width={NODE_W} height={h} className="absolute inset-0" aria-hidden><Shape type={type} w={NODE_W} h={h} stroke={color} width={selected || data.active ? 3 : 1.75} /></svg>
      <div className={cn("relative flex h-full flex-col items-center justify-center text-center", type === "decision" ? "px-12" : "px-7")}>
        {short ? <span className="flex items-center gap-1.5 text-sm font-semibold"><Icon className="size-3.5" style={{ color }} />{text}</span> : <>
          <span className="flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-muted-foreground"><Icon className="size-3" style={{ color }} />{tr(NODE_LABELS[type])}</span>
          <span className="line-clamp-2 max-w-full break-words font-mono text-xs font-medium leading-snug">{text}</span></>}
      </div>
      {data.issue && <span className={cn("absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full text-xs font-bold text-white", data.warning ? "bg-[#8a5200]" : "bg-[#b3261e]")} aria-hidden>!</span>}
      {HAS_INPUT(type) && <Handle type="target" id="in" position={Position.Top} />}
      {(type === "while" || type === "for") && <Handle type="target" id="back" position={Position.Left} title={tr("Connect the end of the body here")} />}
      {OUTPUTS[type].map((o) => <Handle key={o} type="source" id={o} position={PORT[o].position} title={tr(PORT[o].name)} />)}
    </div>
  );
});

/** Orthogonal path through the given points with rounded corners. */
function rounded(pts: [number, number][]) {
  const p = pts.filter((a, i) => !i || Math.abs(a[0] - pts[i - 1][0]) + Math.abs(a[1] - pts[i - 1][1]) > 0.5);
  let d = `M${p[0]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(10, la / 2, lc / 2);
    d += `L${b[0] + ((a[0] - b[0]) / la) * r},${b[1] + ((a[1] - b[1]) / la) * r}Q${b} ${b[0] + ((c[0] - b[0]) / lc) * r},${b[1] + ((c[1] - b[1]) / lc) * r}`;
  }
  return `${d}L${p.at(-1)}`;
}
const Line = memo(function Line({ sourceX: sx, sourceY: sy, targetX: tx, targetY: ty, sourcePosition, targetPosition, sourceHandleId, targetHandleId, data, selected, markerEnd }: EdgeProps<FlowLine>) {
  const side = sourceHandleId === "true" || sourceHandleId === "false" || sourceHandleId === "done";
  const center = side ? (sourceHandleId === "true" ? sx + NODE_W / 2 : sx - NODE_W / 2) : sx;
  let path: string;
  if (targetHandleId === "back") {
    const x = data?.backX ? tx + NODE_W / 2 + data.backX : Math.min(sx, tx) - 60, y = Math.max(sy + 16, data?.backY ? ty - 34 + data.backY : sy + 24);
    const lane = side ? center + (data?.lane ?? (sourceHandleId === "true" ? -1 : 1) * (NODE_W / 2 + 34)) : sx;
    path = rounded([[sx, sy], ...(side ? [[lane, sy] as [number, number]] : []), [lane, y], [x, y], [x, ty], [tx, ty]]);
  } else if (side && data?.lane && ty > sy + 40) {
    const x = center + data.lane;
    path = rounded([[sx, sy], [x, sy], [x, ty - 20], [tx, ty - 20], [tx, ty]]);
  } else if (side && ty > sy + 20 && (sourceHandleId === "true" ? tx < sx - 4 : tx > sx + 4)) path = rounded([[sx, sy], [tx, sy], [tx, ty]]);
  else [path] = getSmoothStepPath({ sourceX: sx, sourceY: sy, targetX: tx, targetY: ty, sourcePosition, targetPosition, borderRadius: 10 });
  const label = sourceHandleId && sourceHandleId !== "out" ? PORT[sourceHandleId]?.name : null;
  const lx = sourceHandleId === "true" ? sx - 24 : side ? sx + 24 : sx + 24, ly = side ? sy - 11 : sy + 14;
  const color = data?.active ? "var(--primary)" : selected ? "var(--ring)" : "var(--muted-foreground)";
  return (
    <>
      <BaseEdge path={path} markerEnd={markerEnd} interactionWidth={22} className={data?.active ? "edge-active" : undefined} style={{ stroke: color, strokeWidth: data?.active || selected ? 3 : 1.6 }} />
      {label && <EdgeLabelRenderer><span className={cn("pointer-events-none absolute rounded px-1 text-[10px] font-semibold", data?.active ? "bg-primary text-primary-foreground" : "bg-background text-muted-foreground")} style={{ transform: `translate(-50%,-50%) translate(${lx}px,${ly}px)` }}>{label}</span></EdgeLabelRenderer>}
    </>
  );
});
const nodeTypes = Object.fromEntries(NODE_TYPES.map((t) => [t, Block])), edgeTypes = { line: Line };

export interface CanvasProps {
  chart: Flowchart;
  /** Leave out for a read-only chart. */
  doc?: FlowDocument;
  issues?: { nodeId?: string; message: string; severity: string }[];
  activeNode?: string | null;
  activeEdge?: { source: string; handle: string } | null;
  failed?: boolean;
  minimap?: boolean;
  className?: string;
  onSelectNode?: (id: string | null) => void;
  fitKey?: unknown;
  /** The step to explain. Shows the variables above the chart and, with `explain`, a popup beside the block. */
  story?: Story | null;
  explain?: boolean;
}
function Inner({ chart, doc, issues = [], activeNode, activeEdge, failed, minimap = true, onSelectNode, fitKey, follow }: CanvasProps & { follow?: boolean }) {
  const tr = useTr(), rf = useReactFlow(), { resolvedTheme } = useTheme(), moving = useRef(false);
  const sel = useMemo(() => new Set(doc?.selected ?? []), [doc?.selected]);
  const nodes = useMemo<BlockNode[]>(() => chart.nodes.map((n) => {
    const issue = issues.find((i) => i.nodeId === n.id);
    return { id: n.id, type: n.type, position: n.position, width: NODE_W, height: nodeHeight(n.type), measured: { width: NODE_W, height: nodeHeight(n.type) }, selected: sel.has(n.id), data: { block: n.data, issue: issue?.message, warning: issue?.severity === "warning", active: n.id === activeNode, failed: failed && n.id === activeNode } };
  }), [chart.nodes, issues, sel, activeNode, failed]);
  const edges = useMemo<FlowLine[]>(() => chart.edges.map((e) => {
    const active = activeEdge?.source === e.source && activeEdge.handle === e.sourceHandle;
    return { id: e.id, source: e.source, target: e.target, sourceHandle: e.sourceHandle, targetHandle: e.targetHandle ?? "in", type: "line", selected: sel.has(e.id), data: { lane: e.lane, backX: e.backX, backY: e.backY, active }, zIndex: active ? 5 : 0,
      markerEnd: { type: MarkerType.ArrowClosed, width: 16, height: 16, color: active ? "var(--primary)" : "var(--muted-foreground)" } };
  }), [chart.edges, sel, activeEdge]);

  const store = useStoreApi(), latest = useRef(nodes);
  useEffect(() => { latest.current = nodes; }, [nodes]);
  const ready = useStore((s) => s.width > 0 && s.height > 0);
  useEffect(() => { if (ready) { const t = setTimeout(() => {
    // Blocks stay large enough to read. A chart that is too long starts at the top instead of shrinking.
    const { width, height } = store.getState(), b = rf.getNodesBounds(latest.current), pad = 36;
    const all = Math.min((width - 2 * pad) / b.width, (height - 2 * pad) / b.height), zoom = Math.min(1.25, Math.max(all, Math.min(0.8, (width - 2 * pad) / b.width), 0.35));
    void rf.setViewport({ zoom, x: width / 2 - (b.x + b.width / 2) * zoom, y: all >= zoom ? height / 2 - (b.y + b.height / 2) * zoom : pad - b.y * zoom });
  }, 30); return () => clearTimeout(t); } }, [ready, fitKey, rf, store]);
  // Keep the running block visible. While steps are explained, also keep room for the block that comes next.
  useEffect(() => {
    const n = activeNode && chart.nodes.find((x) => x.id === activeNode);
    if (!n || !ready) return;
    const { x, y, zoom } = rf.getViewport(), box = store.getState();
    const px = n.position.x * zoom + x, py = n.position.y * zoom + y;
    if (!box.width || !box.height || !Number.isFinite(zoom)) return;
    const spare = follow ? Math.min(130, box.height / 4) : 0;
    if (px < 0 || py < 0 || px + NODE_W * zoom > box.width || py + nodeHeight(n.type) * zoom > box.height - spare) rf.setCenter(n.position.x + NODE_W / 2, n.position.y + 40 + spare / 3 / zoom, { zoom, duration: 250 });
  }, [activeNode, chart.nodes, rf, store, ready, follow]);

  const select = useCallback((changes: (NodeChange | EdgeChange)[]) => {
    if (!doc) return;
    const picks = changes.filter((c) => c.type === "select");
    if (!picks.length) return;
    doc.setSelected((prev) => { const s = new Set(prev); for (const c of picks) if (c.selected) { s.delete(c.id); s.add(c.id); } else s.delete(c.id); return [...s]; });
  }, [doc]);
  const onNodesChange = (changes: NodeChange<BlockNode>[]) => {
    if (!doc) return;
    select(changes);
    const moves = new Map(changes.flatMap((c) => (c.type === "position" && c.position && c.dragging !== undefined ? [[c.id, c.position] as const] : [])));
    if (moves.size) { if (!moving.current) { doc.beginMove(); moving.current = true; } doc.move(moves); }
  };
  const onConnect = (c: Connection) => { const p = doc?.connect(c.source, c.sourceHandle ?? "out", c.target, c.targetHandle ?? undefined); if (p) toast.error(p); };
  const onDrop = (e: DragEvent) => {
    const type = e.dataTransfer.getData("application/codeflow") as FlowNodeType;
    if (!doc || !NODE_TYPES.includes(type)) return;
    e.preventDefault();
    const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
    doc.add(type, { x: p.x - NODE_W / 2, y: p.y - 30 });
  };
  const labels = useMemo(() => ({ "controls.ariaLabel": tr("Zoom"), "controls.zoomIn.ariaLabel": tr("Zoom in"), "controls.zoomOut.ariaLabel": tr("Zoom out"), "controls.fitView.ariaLabel": tr("Show the whole flowchart"), "minimap.ariaLabel": tr("Small map of the flowchart") }), [tr]);
  return (
    <ReactFlow
      nodes={nodes} edges={edges} nodeTypes={nodeTypes} edgeTypes={edgeTypes} colorMode={resolvedTheme === "dark" ? "dark" : "light"} proOptions={{ hideAttribution: false }} ariaLabelConfig={labels}
      nodesDraggable={!!doc} nodesConnectable={!!doc} elementsSelectable={!!doc || !!onSelectNode} edgesFocusable={!!doc} deleteKeyCode={null} minZoom={0.2} maxZoom={2} connectionRadius={34}
      onNodesChange={onNodesChange} onEdgesChange={select} onConnect={onConnect} isValidConnection={(c) => !connectionProblem(chart, { source: c.source, sourceHandle: c.sourceHandle, target: c.target })}
      onNodeDragStop={() => { moving.current = false; }} onNodeClick={(_, n) => onSelectNode?.(n.id)} onPaneClick={() => onSelectNode?.(null)}
      onDragOver={(e) => { if (doc) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } }} onDrop={onDrop}
    >
      <Background variant={BackgroundVariant.Dots} gap={20} size={1.4} color="var(--grid)" />
      <Controls showInteractive={false} position="bottom-left" />
      {minimap && <MiniMap pannable zoomable position="bottom-right" className="!hidden md:!block" style={{ width: 130, height: 90 }} nodeColor={(n) => `var(${BLOCKS[n.type as FlowNodeType]?.color ?? "--node-process"})`} />}
    </ReactFlow>
  );
}
const never = () => () => {};
export function FlowCanvas({ className, story, explain = true, ...p }: CanvasProps) {
  // The theme and size are only known in the browser, so the server renders an empty frame.
  const mounted = useSyncExternalStore(never, () => true, () => false);
  return <div data-flow-canvas={p.doc ? "" : undefined} className={cn("flex h-full min-h-64 w-full flex-col", className)}>{mounted && <>{story && <VariableBar story={story} />}<div className="relative min-h-0 flex-1 overflow-hidden"><ReactFlowProvider><Inner {...p} follow={!!story} />{story && explain && <StepPopup story={story} chart={p.chart} handle={p.activeEdge?.handle} />}</ReactFlowProvider></div></>}</div>;
}
/** Renders the whole chart, not only the visible part. */
export async function exportImage(root: HTMLElement, chart: Flowchart, kind: "png" | "svg") {
  const view = root.querySelector<HTMLElement>(".react-flow__viewport");
  if (!view) throw new Error("There is no flowchart to export.");
  const b = getNodesBounds(chart.nodes.map((n) => ({ ...n, width: NODE_W, height: nodeHeight(n.type) }))), pad = 90;
  const lib = await import("html-to-image");
  const opts = { width: b.width + pad * 2, height: b.height + pad * 2, backgroundColor: getComputedStyle(document.body).backgroundColor, skipFonts: true, style: { width: `${b.width + pad * 2}px`, height: `${b.height + pad * 2}px`, transform: `translate(${pad - b.x}px, ${pad - b.y}px) scale(1)` } };
  return kind === "png" ? lib.toPng(view, { ...opts, pixelRatio: 2 }) : lib.toSvg(view, opts);
}
