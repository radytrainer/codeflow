import { Check, MessageCircleQuestion, Scale, Timer, X } from "lucide-react";
import type { CSSProperties } from "react";
import { PlayBand, PublicHero } from "@/components/layout/public-parts";
import { useTr } from "#tr";
import { pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("About");
const VALUES = [
  [Timer, "#15803d", "Understanding before speed", "No activity rewards you for being fast."],
  [MessageCircleQuestion, "#7c3aed", "Questions before answers", "Hints and the tutor point to the problem and leave the solution to you."],
  [Scale, "#c2410c", "Honest results", "If the converter does not support your code, it says so and shows the line."],
] as const;
const DATA: [string, string, [boolean, string][]][] = [
  ["Your work", "Flowcharts, code and results", [[true, "You"], [true, "Your teachers"], [true, "Administrators"], [false, "Other students"]]],
  ["The leaderboard", "Your name and XP, in your own class only", [[true, "Your classmates, unless you hide yourself in Settings"], [false, "Other classes"]]],
  ["The AI tutor", "When it is enabled, it receives", [[true, "Your question"], [true, "The exercise and the work on screen"], [false, "Your name or email"], [false, "Your progress"]]],
];
export default function About() {
  const tr = useTr();
  return <><PublicHero position={6} title={tr("About CodeFlow")}><p>{tr("Many beginners can read a line of code and still not know what a program will do. CodeFlow is for that gap: the logic between the lines.")}</p></PublicHero>
    <div className="mx-auto max-w-6xl space-y-16 px-5 py-14">
      <section className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14"><div><h2 className="text-3xl font-semibold">{tr("Three views of the same idea")}</h2><p className="mt-4 text-lg text-muted-foreground">{tr("CodeFlow is made for high school and first-year IT students, and for the teachers who guide them. A flowchart, a Python program and a JavaScript program are treated as three views of the same idea, so learning a second language starts from something you already understand.")}</p></div>
        <div className="map-world min-w-0 space-y-3 rounded-2xl p-4 sm:p-7" style={{ "--w": "#0f766e" } as CSSProperties}>
          <div className="flex items-center gap-4"><span className="w-20 shrink-0 text-sm font-semibold sm:w-24">{tr("Flowchart")}</span><svg role="img" aria-label={tr("Output block: Hello")} viewBox="0 0 160 44" className="h-14 min-w-0"><path d="M18 2H158L142 42H2Z" fill="var(--card)" stroke="var(--w)" strokeWidth="3" strokeLinejoin="round" /><text x="80" y="27" textAnchor="middle" fontSize="15" fontWeight="600" fill="var(--foreground)" fontFamily="var(--font-mono)">&quot;Hello&quot;</text></svg></div>
          {[["Python", 'print("Hello")'], ["JavaScript", 'console.log("Hello");']].map(([a, b]) => <div key={a} className="flex items-center gap-4"><span className="w-20 shrink-0 sm:w-24 text-sm font-semibold">{a}</span><code className="min-w-0 overflow-x-auto rounded-lg bg-card px-3 py-2.5 font-mono text-sm sm:px-4">{b}</code></div>)}
        </div></section>
      <section><h2 className="text-3xl font-semibold">{tr("What we value")}</h2><ul className="mt-6 grid gap-4 md:grid-cols-3">{VALUES.map(([Icon, color, t, d]) => <li key={t} style={{ "--w": color } as CSSProperties} className="map-stop map-world overflow-hidden rounded-2xl border"><div className="grid h-32 place-items-center"><Icon aria-hidden className="size-16 text-(--w)" strokeWidth={1.75} /></div><div className="h-full bg-card p-5"><h3 className="text-xl font-semibold">{tr(t)}</h3><p className="mt-1.5 text-muted-foreground">{tr(d)}</p></div></li>)}</ul></section>
      <section><h2 className="text-3xl font-semibold">{tr("Who can see your data")}</h2><div className="mt-6 grid gap-4 md:grid-cols-3">{DATA.map(([t, d, rows]) => <div key={t} className="rounded-2xl border bg-card p-5"><h3 className="text-xl font-semibold">{tr(t)}</h3><p className="mt-1 text-sm text-muted-foreground">{tr(d)}</p><ul className="mt-4 space-y-2.5">{rows.map(([yes, who]) => <li key={who} className="flex items-start gap-2.5"><span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${yes ? "bg-good text-primary-foreground" : "bg-muted text-muted-foreground"}`}>{yes ? <Check aria-label={tr("Yes")} className="size-3.5" strokeWidth={3} /> : <X aria-label={tr("No")} className="size-3.5" strokeWidth={3} />}</span>{tr(who)}</li>)}</ul></div>)}</div></section>
    </div>
    <PlayBand title={tr("See it for yourself")}>{tr("Play level 1 without an account.")}</PlayBand></>;
}
