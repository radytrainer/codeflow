import type { ReactNode } from "react";
const box = { fill: "var(--card)", stroke: "var(--w)", strokeWidth: 3, strokeLinejoin: "round" as const }, bar = (x: number, y: number, w: number, strong = false) => <rect x={x} y={y} width={w} height="7" rx="3.5" fill={strong ? "var(--w)" : "var(--prop-1)"} />;
const line = (d: string, extra = "") => <path d={d} fill="none" stroke="var(--w)" strokeWidth="3" strokeLinecap="round" className={extra} />;
const ART: Record<string, ReactNode> = {
  BUILD: <>{line("M120 38V52M120 80V94M168 66H214V94", "edge-active")}<rect x="86" y="12" width="68" height="26" rx="13" fill="var(--w)" /><path d="M120 50L168 66L120 82L72 66Z" {...box} /><rect x="86" y="96" width="68" height="28" rx="4" {...box} /><path d="M190 96H246L238 124H182Z" {...box} />{bar(102, 106, 36)}{bar(200, 106, 28)}{bar(104, 62, 32, true)}</>,
  CODE: <><rect x="58" y="12" width="204" height="112" rx="10" {...box} /><path d="M58 34H262" stroke="var(--w)" strokeWidth="3" /><circle cx="74" cy="23" r="4" fill="var(--w)" /><circle cx="88" cy="23" r="4" fill="var(--prop-1)" />{bar(76, 48, 30, true)}{bar(112, 48, 62)}{bar(94, 66, 78)}{bar(94, 84, 34, true)}{bar(134, 84, 54)}{bar(76, 102, 40)}<rect x="122" y="98" width="4" height="15" fill="var(--w)" className="caret" /></>,
  PREDICT: <><rect x="40" y="22" width="112" height="92" rx="10" {...box} />{bar(56, 40, 40, true)}{bar(56, 58, 72)}{bar(70, 76, 54)}{bar(56, 94, 34, true)}{line("M160 68H188", "edge-active")}<path d="M212 26H288L274 110H198Z" {...box} /><text x="243" y="84" textAnchor="middle" fontSize="46" fontWeight="700" fill="var(--ink)" fontFamily="var(--font-display)">?</text></>,
  DEBUG: <>{line("M104 68H128M192 68H216")}<rect x="32" y="48" width="72" height="40" rx="6" {...box} /><rect x="216" y="48" width="72" height="40" rx="6" {...box} />{bar(50, 64, 36)}{bar(234, 64, 36)}<g className="bug" stroke="var(--w)" strokeWidth="4" strokeLinecap="round"><path d="M142 54L132 46M140 70H128M142 84L132 94M178 54L188 46M180 70H192M178 84L188 94M154 44L148 34M166 44L172 34" /><ellipse cx="160" cy="70" rx="20" ry="27" fill="var(--w)" stroke="none" /><path d="M160 54V96" stroke="var(--card)" strokeWidth="3" /><circle cx="152" cy="68" r="3.5" fill="var(--card)" stroke="none" /><circle cx="168" cy="80" r="3.5" fill="var(--card)" stroke="none" /></g></>,
};
/** A small moving picture of what a student does in each mode. */
export const ModeArt = ({ mode }: { mode: string }) => <svg aria-hidden viewBox="0 0 320 136" className="relative mx-auto h-40 w-full max-w-sm">{ART[mode]}</svg>;
/** Literal colours, because lighter and darker tones are mixed from them. */
export const MODES = [
  { mode: "BUILD", color: "#17805a", title: "Build flowchart", text: "Read a problem and build the solution with blocks. Your flowchart is tested with several inputs." },
  { mode: "CODE", color: "#2463c4", title: "Write code", text: "Solve the problem in Python or JavaScript and see its flowchart next to your code." },
  { mode: "PREDICT", color: "#7a45c2", title: "Predict output", text: "Read a program and predict its output, variables, repetitions or decisions before it runs." },
  { mode: "DEBUG", color: "#b85c08", title: "Debug the logic", text: "A program gives wrong results. Find out why and repair it." },
] as const;
