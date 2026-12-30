"use client";
import { ArrowLeft, BookOpen, Check, type LucideIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";
import { WorldScene } from "@/components/dashboard/world-scene";
import Link from "@/components/ui/link";
import { cn } from "@/lib/utilities/cn";
import { PATHS, type Shape, STOPS } from "./mission-map";
import { useTr } from "#tr";

/** A stop on the road through a level. Without a mode it is a lesson, without a link it is locked. */
export interface TrailStop { id: string; title: string; href: string | null; done: boolean; mode?: string }
export interface Place { position: number; back: { href: string; label: string }; stops: TrailStop[] }

/** A flowchart symbol without the raised edge of the map tokens, for use at any size. */
export function StopSymbol({ shape, icon: Icon, state, className }: { shape: Shape; icon: LucideIcon; state: "done" | "open"; className?: string }) {
  return (
    <span aria-hidden className={cn("relative block size-9 shrink-0", className)}>
      <svg viewBox="-3 -3 78 78" className="size-full"><path d={PATHS[shape]} strokeWidth={5} strokeLinejoin="round" className="transition-colors duration-300" fill={state === "done" ? "var(--w)" : "var(--card)"} stroke="var(--w)" /></svg>
      <Icon className={cn("absolute inset-0 m-auto size-[38%]", state === "done" ? "text-white" : "text-(--ink)")} strokeWidth={2.4} />
    </span>
  );
}

/** All stops of a level in one row. Missions show only the name of the current one, because there are more of them. */
function Trail({ stops, current, label }: { stops: TrailStop[]; current: string; label: string }) {
  const tr = useTr();
  const row = useRef<HTMLElement>(null);
  // On a phone the row is wider than the screen, so bring the current stop to the middle.
  useEffect(() => { const n = row.current, on = n?.querySelector<HTMLElement>("[aria-current]"); if (n && on) n.scrollLeft += on.getBoundingClientRect().left - n.getBoundingClientRect().left - (n.clientWidth - on.offsetWidth) / 2; }, [current]);
  return (
    <nav ref={row} aria-label={label} className="relative overflow-x-auto border-t bg-card px-3 py-2 sm:px-5">
      <ol className="flex w-max min-w-full items-center">{stops.map((s, i) => {
        const on = s.id === current, { shape, icon } = s.mode ? (STOPS[s.mode] ?? STOPS.BUILD) : { shape: "oval" as const, icon: BookOpen };
        const body = <><StopSymbol shape={shape} icon={s.done ? Check : icon} state={s.done ? "done" : "open"} /><span className={cn("text-sm", on ? "font-semibold" : "font-medium text-muted-foreground group-hover:text-foreground", s.mode && !on && "sr-only")}>{s.title}</span>{s.done && <span className="sr-only">{tr(", done")}</span>}</>;
        const cls = cn("group flex min-h-11 items-center gap-2 rounded-xl px-2 py-1 transition-colors", on && "bg-[color-mix(in_oklab,var(--w)_16%,var(--card))] pr-3.5");
        return <li key={s.id} className="flex items-center">{i > 0 && <span aria-hidden className={cn("mx-1 h-1 w-4 rounded-full sm:w-7", stops[i - 1].done ? "bg-(--w)" : "bg-border")} />}
          {s.href ? <Link href={s.href} title={s.title} aria-current={on ? "page" : undefined} className={cn(cls, !on && "hover:bg-muted")}>{body}</Link> : <span title={s.title} className={cn(cls, !on && "opacity-55")}>{body}</span>}</li>;
      })}</ol>
    </nav>
  );
}

/** The top of every page that opens from the map, so a lesson or mission still feels like part of its world. */
export function StopHeader({ place, current, trailLabel, title, description, symbol, meta, actions }: { place: Place; current?: string; trailLabel?: string; title: string; description?: ReactNode; symbol?: ReactNode; meta?: ReactNode; actions?: ReactNode }) {
  const tr = useTr();
  return (
    <WorldScene position={place.position} props={[[70, 34], [81, 12], [92, 40]]} propsClass="hidden lg:block" className="rounded-2xl border">
      <header className="relative p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href={place.back.href} className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-card px-3 text-sm font-semibold transition-colors hover:bg-muted"><ArrowLeft aria-hidden className="size-4" />{place.back.label}</Link>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
        <div className="mt-5 flex items-center gap-4 sm:mt-7 sm:gap-6">
          {symbol && <span className="hidden shrink-0 sm:block">{symbol}</span>}
          <div className="min-w-0 lg:max-w-[62%]"><h1 className="text-3xl font-bold leading-tight sm:text-4xl">{title}</h1>
            {description && <p className="mt-1.5 max-w-prose sm:text-lg">{description}</p>}{meta && <div className="mt-3 flex flex-wrap items-center gap-2">{meta}</div>}</div>
        </div>
      </header>
      {current && place.stops.length > 1 && <Trail stops={place.stops} current={current} label={trailLabel ?? tr("Stops in this level")} />}
    </WorldScene>
  );
}
/** A label that stays readable on the landscape. */
export const Tag = ({ children }: { children: ReactNode }) => <span className="inline-flex items-center gap-1.5 rounded-lg bg-card px-2.5 py-1 text-sm font-medium [&_svg]:size-4 [&_svg]:text-(--ink)">{children}</span>;
