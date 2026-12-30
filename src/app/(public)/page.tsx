import { Bug, Code2, Eye, Workflow } from "lucide-react";
import Link from "@/components/ui/link";
import { GuestMap } from "@/components/guest/guest-pages";
import { LiveDemo } from "@/components/flowchart/live-demo";
import { Button } from "@/components/ui";
import { getGuestLevels } from "@/features/guest/service";
import { getTr } from "@/lib/i18n/server";
const MODES = [
  [Workflow, "Build", "Read a problem and solve it with blocks. Tests check the result, not the drawing.", "--node-process"],
  [Code2, "Write code", "Write Python or JavaScript and see the flowchart it describes.", "--node-io"],
  [Eye, "Predict", "Trace a program in your head, then compare your answer with the real run.", "--node-loop"],
  [Bug, "Debug", "Find the faulty block in a broken program and repair it.", "--node-decision"],
] as const;
export default async function Home() {
  const tr = await getTr();
  const levels = await getGuestLevels();
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-12 lg:grid-cols-[5fr_7fr] lg:py-20">
        <div><h1 className="text-4xl font-bold leading-[1.08] sm:text-5xl">{tr("See the logic before you write the code")}</h1>
          <p className="mt-5 max-w-md text-lg text-muted-foreground">{tr("Draw a flowchart, read it as Python and JavaScript, and step through it one instruction at a time. Move the score to change which path runs.")}</p>
          <div className="mt-7 flex flex-wrap gap-3"><Button asChild size="lg"><Link href="/missions">{tr("Play now")}</Link></Button><Button asChild size="lg" variant="outline"><Link href="/workspace">{tr("Draw a flowchart")}</Link></Button><Button asChild size="lg" variant="outline"><Link href="/register">{tr("Create a free account")}</Link></Button></div></div>
        <LiveDemo />
      </section>
      {levels.length > 0 && <section className="mx-auto max-w-[1500px] px-4 pb-14 sm:px-6"><div className="mb-6 flex flex-wrap items-end justify-between gap-4"><div><h2 className="text-3xl font-semibold">{tr("Start the first level now")}</h2><p className="mt-2 text-muted-foreground">{tr("You can play all of {title} without an account. Log in when you want to go further.", { title: levels[0].title })}</p></div><Button asChild variant="outline"><Link href="/missions">{tr("See the whole map")}</Link></Button></div><GuestMap levels={levels} preview /></section>}
      <section className="border-y bg-card"><div className="mx-auto max-w-6xl px-5 py-14"><h2 className="max-w-xl text-3xl font-semibold">{tr("Four ways to practise the same idea")}</h2>
        <div className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2">{MODES.map(([Icon, t, d, c]) => <div key={t} className="flex gap-4"><Icon className="mt-1 size-6 shrink-0" style={{ color: `var(${c})` }} /><div><h3 className="text-lg font-semibold">{tr(t)}</h3><p className="mt-1 text-muted-foreground">{tr(d)}</p></div></div>)}</div></div></section>
      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-2">
        <div><h2 className="text-2xl font-semibold">{tr("For students")}</h2><p className="mt-2 text-muted-foreground">{tr("Eight levels lead from your first Start block to complete programs with functions and arrays. Hints come one at a time, and accuracy counts more than speed.")}</p><Link className="mt-4 inline-block font-medium text-primary underline-offset-4 hover:underline" href="/learning-paths">{tr("Look at the eight levels")}</Link></div>
        <div><h2 className="text-2xl font-semibold">{tr("For teachers")}</h2><p className="mt-2 text-muted-foreground">{tr("Create classes, write your own missions, set deadlines, open any submitted flowchart or program, and see which concepts a class finds difficult.")}</p><Link className="mt-4 inline-block font-medium text-primary underline-offset-4 hover:underline" href="/features">{tr("Look at the teaching tools")}</Link></div>
      </section>
    </>
  );
}
