import type { FlowNodeType } from "@/engine/flowchart/types";
/** The outline of a block. Used by the editor and by pictures of blocks elsewhere. */
export function Shape({ type, w, h, stroke, width }: { type: FlowNodeType; w: number; h: number; stroke: string; width: number }) {
  const p = { fill: "var(--card)", stroke, strokeWidth: width, vectorEffect: "non-scaling-stroke" as const };
  const i = width / 2 + 0.5;
  const tint = { fill: stroke, opacity: 0.09, stroke: "none" };
  const poly = (pts: string) => <><polygon points={pts} {...p} strokeLinejoin="round" /><polygon points={pts} {...tint} /></>;
  const rect = (rx: number) => <><rect x={i} y={i} width={w - 2 * i} height={h - 2 * i} rx={rx} {...p} /><rect x={i} y={i} width={w - 2 * i} height={h - 2 * i} rx={rx} {...tint} /></>;
  if (type === "decision") return poly(`${w / 2},${i} ${w - i},${h / 2} ${w / 2},${h - i} ${i},${h / 2}`);
  if (type === "input" || type === "output") return poly(`${18},${i} ${w - i},${i} ${w - 18},${h - i} ${i},${h - i}`);
  if (type === "while" || type === "for") return poly(`${18},${i} ${w - 18},${i} ${w - i},${h / 2} ${w - 18},${h - i} ${18},${h - i} ${i},${h / 2}`);
  if (["start", "end", "break", "continue"].includes(type)) return rect(h / 2);
  if (type === "function" || type === "call") return <>{rect(4)}<path d={`M10 ${i}V${h - i}M${w - 10} ${i}V${h - i}`} stroke={stroke} strokeWidth={1.5} /></>;
  return rect(type === "return" ? 16 : 5);
}
