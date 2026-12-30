"use client";
import Link from "@/components/ui/link";
import { Button } from "@/components/ui";
import { useTr } from "#tr";
export const SaveProgress = () => { const tr = useTr(); return (
  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#0d2a20] px-4 py-3 text-sm text-white"><p>{tr("Your progress is only in this browser. Log in to save it, earn XP and open more levels.")}</p><div className="flex gap-2"><Button asChild size="sm" className="bg-[#ffc83d] text-[#2b1d00] hover:bg-[#ffd667]"><Link href="/register">{tr("Create account")}</Link></Button><Button asChild size="sm" variant="ghost" className="text-white hover:bg-white/10 hover:text-white"><Link href="/login">{tr("Log in")}</Link></Button></div></div>
); };
