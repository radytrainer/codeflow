import Link from "@/components/ui/link";
import { useTr } from "#tr";
/** The mark is a decision diamond with one path leading on. */
export const Brand = ({ href = "/", short }: { href?: string; short?: boolean }) => { const tr = useTr(); return (
  <Link href={href} aria-label={tr("CodeFlow")} className="flex items-center gap-2 rounded-md font-display text-lg font-semibold tracking-tight">
    <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden><path d="M13 3 23 13 13 23 3 13Z" fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinejoin="round" /><path d="M23 13h4v13h-7" fill="none" stroke="var(--node-decision)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>{!short && tr("CodeFlow")}
  </Link>
); };
