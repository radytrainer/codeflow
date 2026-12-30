"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import Link from "@/components/ui/link";
import { cn } from "@/lib/utilities/cn";
import { useTr } from "#tr";
export function PublicNav({ links }: { links: string[][] }) {
  const tr = useTr();
  const path = usePathname(), nav = useRef<HTMLElement>(null);
  // On a phone the row scrolls sideways, so bring the current page into view.
  useEffect(() => { const n = nav.current, on = n?.querySelector<HTMLElement>("[aria-current]"); if (n && on) n.scrollLeft = on.offsetLeft - n.offsetLeft - (n.clientWidth - on.offsetWidth) / 2; }, [path]);
  return <nav ref={nav} aria-label={tr("Main")} className="order-last flex w-full gap-1 overflow-x-auto text-sm md:order-none md:w-auto">{links.map(([h, l]) => { const on = path === h || path.startsWith(`${h}/`); return <Link key={h} href={h} aria-current={on ? "page" : undefined} className={cn("whitespace-nowrap rounded-lg px-3 py-2 font-medium transition-colors", on ? "bg-[#ffc83d] text-[#2b1d00]" : "text-muted-foreground hover:bg-muted hover:text-foreground")}>{l}</Link>; })}</nav>;
}
