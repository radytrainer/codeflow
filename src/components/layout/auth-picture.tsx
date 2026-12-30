"use client";
import { Shape } from "@/components/flowchart/shape";
import type { FlowNodeType } from "@/engine/flowchart/types";
import { useTr } from "#tr";
type Step = { type: FlowNodeType; text: string; color: string };
const NODE = { terminal: "--node-terminal", io: "--node-io", process: "--node-process", decision: "--node-decision" };
const clip = (s: string, n = 14) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const W = 210, GAP = 34, heightOf = (t: FlowNodeType) => (t === "decision" ? 84 : t === "start" || t === "end" ? 42 : 54);

/** The form as a flowchart: the step the person is at is highlighted, and `failed` shows the way back. */
function Flow({ steps, at, failed, busy }: { steps: Step[]; at: number; failed?: boolean; busy?: boolean }) {
  const tr = useTr();
  const tops: number[] = [];
  steps.forEach((s, i) => tops.push(i ? tops[i - 1] + heightOf(steps[i - 1].type) + GAP : 6));
  const height = tops.at(-1)! + heightOf(steps.at(-1)!.type) + 10, d = steps.findIndex((s) => s.type === "decision"), left = 50, cx = left + W / 2;
  return (
    <svg aria-hidden viewBox={`0 0 340 ${height}`} className="mx-auto w-full max-w-sm">
      {steps.slice(1).map((_, i) => { const y1 = tops[i] + heightOf(steps[i].type), done = i < at && !(failed && i >= d); return <path key={i} d={`M${cx} ${y1}V${tops[i + 1] - 3}`} fill="none" stroke={done ? "var(--w)" : "var(--prop-2)"} strokeWidth={done ? 5 : 3} className={i === at || (busy && i === at - 1) ? "edge-active" : undefined} strokeLinecap="round" />; })}
      {d > 0 && <>
        <path d={`M${left + W} ${tops[d] + 42}H318V${tops[d - 1] + 27}H${left + W + 2}`} fill="none" stroke={failed ? "var(--danger)" : "var(--prop-1)"} strokeWidth={failed ? 5 : 3} strokeLinejoin="round" className={failed ? "edge-active" : undefined} />
        <g fontSize="12" fontWeight="700" fill="var(--ink)"><text x={left + W + 6} y={tops[d] + 34}>{tr("FALSE")}</text><text x={cx + 10} y={tops[d] + 104}>{tr("TRUE")}</text></g></>}
      {steps.map((s, i) => { const h = heightOf(s.type), on = i === at, mono = s.type !== "start" && s.type !== "end"; return <g key={i} transform={`translate(${left} ${tops[i]})`}><g className="transition-transform duration-300 ease-out" style={{ transform: on ? "scale(1.07)" : undefined, transformOrigin: `${W / 2}px ${h / 2}px` }}>
        <Shape type={s.type} w={W} h={h} stroke={`var(${s.color})`} width={on ? 4.5 : 2} /><text x={W / 2} y={h / 2 + 5} textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--foreground)" fontFamily={mono ? "var(--font-mono)" : undefined}>{s.text}</text></g></g>; })}
    </svg>
  );
}
export const LoginPicture = ({ email, password, busy, failed }: { email: string; password: string; busy: boolean; failed: boolean }) => { const tr = useTr(); return (
  <Flow busy={busy} failed={failed && !busy} at={busy ? 3 : failed ? 2 : !email ? 1 : 2} steps={[{ type: "start", text: tr("Start"), color: NODE.terminal }, { type: "input", text: email ? clip(email.split("@")[0]) : tr("email"), color: NODE.io }, { type: "input", text: password ? "•".repeat(Math.min(10, password.length)) : tr("password"), color: NODE.io }, { type: "decision", text: tr("correct ?"), color: NODE.decision }, { type: "end", text: tr("Back to your road"), color: NODE.terminal }]} />
); };
export const RegisterPicture = ({ name, email, password, busy }: { name: string; email: string; password: string; busy: boolean }) => {
  const tr = useTr();
  const first = name.trim().split(/\s+/)[0] ?? "", ready = !!first && !!email && password.length >= 8;
  return <Flow busy={busy} at={busy ? 4 : ready ? 3 : !first ? 1 : 2} steps={[{ type: "start", text: tr("Start"), color: NODE.terminal }, { type: "input", text: first ? tr("name = \"{n}\"", { n: clip(first, 9) }) : tr("name"), color: NODE.io }, { type: "process", text: tr("level = 1"), color: NODE.process }, { type: "output", text: first ? tr("\"Hi, {n}!\"", { n: clip(first, 11) }) : tr("\"Hi!\""), color: NODE.io }, { type: "end", text: tr("Your road begins"), color: NODE.terminal }]} />;
};
