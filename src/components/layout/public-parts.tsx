import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { WorldScene } from "@/components/dashboard/world-scene";
import Link from "@/components/ui/link";
import { useTr } from "#tr";
/** The top of a public page: the title stands in one of the worlds of the game. */
export const PublicHero = ({ position, title, children }: { position: number; title: string; children?: ReactNode }) => (
  <WorldScene position={position} props={[[64, 40], [80, 26], [93, 52]]} propsClass="hidden lg:block" className="border-b">
    <div className="relative mx-auto max-w-6xl px-5 pb-20 pt-12 sm:pb-28 sm:pt-16"><h1 className="max-w-2xl text-4xl font-bold leading-[1.08] sm:text-5xl">{title}</h1>{children && <div className="mt-5 max-w-xl text-lg">{children}</div>}</div>
  </WorldScene>
);
export const PlayBand = ({ title, children }: { title: string; children: ReactNode }) => { const tr = useTr(); return (
  <section className="mx-auto max-w-6xl px-5 pb-16"><div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-[#0d2a20] p-6 text-white sm:p-8">
    <div className="max-w-xl"><h2 className="text-2xl font-semibold sm:text-3xl">{title}</h2><p className="mt-1.5 text-white/80">{children}</p></div>
    <Link href="/missions" className="play text-lg">{tr("Play now")}<ArrowRight aria-hidden className="size-5 shrink-0" /></Link></div></section>
); };
