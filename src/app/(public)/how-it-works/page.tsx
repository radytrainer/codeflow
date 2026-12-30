import { Code2, Lightbulb, type LucideIcon, Play, ShieldCheck, Workflow } from "lucide-react";
import type { ReactNode } from "react";
import { RoadPiece } from "@/components/dashboard/road";
import { worldColor } from "@/components/dashboard/world-scene";
import { Shape } from "@/components/flowchart/shape";
import { PlayBand, PublicHero } from "@/components/layout/public-parts";
import type { FlowNodeType } from "@/engine/flowchart/types";
import { generatePython } from "@/engine/generators/python";
import { javascriptToProgram } from "@/engine/parsers/javascript";
import { useTr } from "#tr";
import { pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("How it works");
/** One small problem is followed through all four steps. */
const python = generatePython(javascriptToProgram(`let price = Number(prompt("Price"));\nif (price >= 50) {\n  price = price * 0.9;\n}\nconsole.log(price);`).program!).code.trimEnd();
const Tests = () => { const tr = useTr(); return <div><p className="font-medium">{tr("A shop gives 10% off when the price is 50 or more. Show the price to pay.")}</p><table className="mt-3 w-full max-w-sm text-left text-sm"><thead><tr className="text-muted-foreground"><th className="border-b py-1.5 font-medium">{tr("Input")}</th><th className="border-b py-1.5 font-medium">{tr("Expected output")}</th></tr></thead><tbody className="font-mono"><tr><td className="border-b py-1.5">80</td><td className="border-b">72</td></tr><tr><td className="py-1.5">30</td><td>30</td></tr></tbody></table></div>; };
const NODES: [FlowNodeType, string, string, number, number, number, number][] = [["start", "Start", "--node-terminal", 90, 4, 100, 30], ["input", "price", "--node-io", 80, 56, 120, 36], ["decision", "price >= 50 ?", "--node-decision", 60, 114, 160, 62], ["process", "price = price * 0.9", "--node-process", 270, 127, 160, 36], ["output", "price", "--node-io", 80, 206, 120, 36], ["end", "End", "--node-terminal", 90, 264, 100, 30]];
const Chart = () => { const tr = useTr(); return <svg role="img" aria-label={tr("Flowchart: start, input price, decision price is 50 or more. If true, price is multiplied by 0.9. Then output price and end.")} viewBox="0 0 440 300" className="w-full max-w-md">
  <g fill="none" stroke="var(--muted-foreground)" strokeWidth="2"><path d="M140 34V56M140 92V114M140 176V206M140 242V264" /><path d="M220 145H270M350 163V224H200" className="edge-active" stroke="var(--w)" strokeWidth="3" /></g>
  <g fontSize="11" fontWeight="600" fill="var(--muted-foreground)"><text x="228" y="138">{tr("TRUE")}</text><text x="146" y="194">{tr("FALSE")}</text></g>
  {NODES.map(([t, text, c, x, y, w, h], i) => <g key={i} transform={`translate(${x} ${y})`}><Shape type={t} w={w} h={h} stroke={`var(${c})`} width={2} /><text x={w / 2} y={h / 2 + 4} textAnchor="middle" fontSize="12.5" fontWeight="600" fill="var(--foreground)" fontFamily={t === "start" || t === "end" ? undefined : "var(--font-mono)"}>{t === "start" || t === "end" ? tr(text) : text}</text></g>)}</svg>; };
const Code = () => <pre className="overflow-x-auto rounded-lg bg-muted px-4 py-3 font-mono text-[13px] leading-6">{python}</pre>;
const Trace = () => { const tr = useTr(); return <ol className="max-w-md space-y-1.5 text-sm">{[["Input", "price = 80"], ["Decision", "80 >= 50 is TRUE"], ["Process", "price = 72"], ["Output", "72"]].map(([a, b], i) => <li key={a} className={`flex items-center gap-3 rounded-lg px-3 py-2 ${i === 2 ? "bg-[color-mix(in_oklab,var(--w)_16%,var(--card))] font-semibold" : "bg-muted"}`}><span className="grid size-6 place-items-center rounded-full bg-card text-xs font-semibold">{i + 1}</span><span className="min-w-20">{tr(a)}</span><span className="font-mono">{b}</span></li>)}</ol>; };
const STEPS: { icon: LucideIcon; title: string; text: string; world: number; picture: ReactNode }[] = [
  { icon: Lightbulb, title: "Think", text: "Each mission starts with a problem in plain language and example tests. You decide what goes in, what happens and what comes out.", world: 1, picture: <Tests /> },
  { icon: Workflow, title: "Draw", text: "Place blocks and connect them. A decision has a TRUE and a FALSE side. A loop has a body and a way out.", world: 2, picture: <Chart /> },
  { icon: Code2, title: "Code", text: "The flowchart is turned into Python and JavaScript while you work. Compare the two and find the block behind each line.", world: 5, picture: <Code /> },
  { icon: Play, title: "Execute", text: "Run the program at your own speed. Watch the variables change, go back a step when something surprises you, then submit.", world: 4, picture: <Trace /> },
];
export default function How() {
  const tr = useTr();
  return <><PublicHero position={1} title={tr("Think. Draw. Code. Execute.")}><p>{tr("Every mission follows the same four steps, in this order. Here is one small problem on its way through all of them.")}</p></PublicHero>
    <div className="mx-auto max-w-6xl px-5 py-14"><ol className="overflow-hidden rounded-2xl border">{STEPS.map((s, i) => <li key={s.title} style={worldColor(s.world)} className="map-world grid grid-rows-[7rem_auto] sm:grid-rows-none sm:grid-cols-[13rem_1fr] lg:grid-cols-[20rem_1fr]">
      <RoadPiece position={s.world} index={i} last={i === STEPS.length - 1} icon={s.icon} state="done" reached onward />
      <div className="min-w-0 px-3 pb-3 sm:py-5 sm:pl-0 sm:pr-5"><div className="map-stop h-full rounded-xl bg-card p-4 sm:p-6"><h2 className="text-2xl font-semibold sm:text-3xl"><span className="text-(--ink)">{i + 1}.</span> {tr(s.title)}</h2><p className="mt-1.5 max-w-[62ch] text-muted-foreground">{tr(s.text)}</p><div className="mt-5">{s.picture}</div></div></div></li>)}</ol>
      <section className="mt-12 flex flex-col gap-5 rounded-2xl border bg-card p-6 sm:flex-row sm:p-8"><span aria-hidden className="grid size-14 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground"><ShieldCheck className="size-7" /></span><div><h2 className="text-2xl font-semibold">{tr("How your work is checked")}</h2><p className="mt-2 max-w-[70ch] text-muted-foreground">{tr("Your program runs against several inputs, including some you cannot see. Any solution that gives the correct results is accepted, as long as it uses the blocks the mission asks for. Nothing you write runs on our server: it reads the structure of your program and works out the result.")}</p></div></section></div>
    <PlayBand title={tr("Take the first step")}>{tr("Start with level 1. You do not need an account.")}</PlayBand></>;
}
