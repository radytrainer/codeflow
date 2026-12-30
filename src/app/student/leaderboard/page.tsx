import { Crown } from "lucide-react";
import { Avatar } from "@/components/dashboard/player";
import { JoinClass } from "@/components/dashboard/student-forms";
import { Badge, Button, Card, Empty, PageHeader, Select } from "@/components/ui";
import { daysAgo } from "@/features/analytics/service";
import { playerLevel } from "@/features/gamification/rules";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
import { cn } from "@/lib/utilities/cn";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Leaderboard");
export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ class?: string }> }) {
  const tr = await getTr();
  const u = await requirePage("STUDENT"), q = await searchParams, mine = (await db.classStudent.findMany({ where: { studentId: u.id }, include: { class: { select: { id: true, name: true } } } })).map((c) => c.class), c = mine.find((x) => x.id === q.class) ?? mine[0];
  if (!c) return <><PageHeader title={tr("Leaderboard")} description={tr("The leaderboard compares you with your own class.")} /><Card><h2 className="mb-3 font-semibold">{tr("Join a class to see it")}</h2><JoinClass /></Card></>;
  const since = daysAgo(7), member = { enrollments: { some: { classId: c.id } }, OR: [{ id: u.id }, { studentProfile: { showOnLeaderboard: true } }] };
  const [users, week] = await Promise.all([db.user.findMany({ where: member, select: { id: true, name: true, studentProfile: { select: { xp: true, showOnLeaderboard: true } } } }), db.xpEvent.groupBy({ by: ["userId"], where: { createdAt: { gte: since }, user: member }, _sum: { amount: true } })]);
  const rows = users.map((x) => ({ ...x, xp: x.studentProfile?.xp ?? 0, week: week.find((w) => w.userId === x.id)?._sum.amount ?? 0 })).sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name));
  const ranked = rows.map((r) => ({ ...r, rank: rows.findIndex((x) => x.xp === r.xp) + 1, me: r.id === u.id })), podium = ranked.slice(0, 3).filter((r) => r.xp > 0), rest = ranked.slice(podium.length), top = rows[0]?.xp ?? 0;
  const me = ranked.find((r) => r.me), above = me && ranked.filter((r) => r.xp > me.xp).at(-1);
  const you = (r: (typeof ranked)[number]) => r.me && <Badge tone="good">{r.studentProfile?.showOnLeaderboard === false ? tr("You, hidden from others") : tr("You")}</Badge>;
  return <div className="max-w-5xl"><PageHeader title={tr("Leaderboard")} description={tr("XP in {name}. It counts what you solved, never how fast you were.", { name: c.name })} actions={mine.length > 1 && <form className="flex gap-2"><Select name="class" aria-label={tr("Class")} defaultValue={c.id}>{mine.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select><Button type="submit" variant="outline">{tr("Show")}</Button></form>} />
    {me && <p className="mb-6 rounded-xl bg-accent px-4 py-3 font-medium text-accent-foreground">{!me.xp ? tr("Complete a lesson or a mission to join the race.") : above ? tr("You are in place {rank}. {n} more XP takes you past {name}.", { rank: me.rank, n: above.xp - me.xp + 1, name: above.name }) : ranked.filter((r) => r.rank === 1).length > 1 ? tr("You share first place.") : tr("You are in first place.")}</p>}
    {podium.length > 0 && <ol aria-label={tr("Top three")} className="flex items-end justify-center gap-2 border-b-8 border-[#12382b] px-1 sm:gap-4">{podium.map((r, i) => <li key={r.id} data-place={r.rank} className={cn("rise flex min-w-0 max-w-64 flex-1 flex-col items-center text-center", ["order-2", "order-1", "order-3"][i])} style={{ animationDelay: `${[240, 120, 0][i]}ms` }}>
      {r.rank === 1 && <Crown aria-hidden className="mb-1 size-8 fill-[#ffc83d] text-[#b98300]" />}
      <Avatar name={r.name} percent={playerLevel(r.xp).percent} level={playerLevel(r.xp).level} className={i ? "size-16 text-2xl sm:size-20" : "size-20 text-3xl sm:size-28 sm:text-4xl"} />
      <p className="mt-3 line-clamp-2 w-full break-words px-1 font-semibold leading-tight">{r.name}</p>{r.me && <p className="mt-1">{you(r)}</p>}<p className="text-sm text-muted-foreground">{tr("+{week} in 7 days", { week: r.week })}</p>
      <div className={cn("mt-3 flex w-full flex-col items-center rounded-t-xl pt-3", ["h-40 bg-[#ffc83d] text-[#2b1d00]", "h-28 bg-[#c3ccd3] text-[#1d262c]", "h-20 bg-[#dc9a64] text-[#2e1702]"][i])}><span className="font-display text-3xl font-bold leading-none"><span className="sr-only">{tr("Place")}{" "}</span>{r.rank}</span><span className="mt-1 font-semibold tabular-nums">{tr("{xp} XP", { xp: r.xp })}</span></div></li>)}</ol>}
    {rest.length > 0 && <ol aria-label={tr("Everyone else")} start={podium.length + 1} className="mt-6 space-y-2">{rest.map((r) => <li key={r.id} data-place={r.rank} className={cn("flex items-center gap-3 rounded-xl border-2 bg-card p-3 sm:gap-4", r.me && "border-primary")}>
      <span className="w-8 shrink-0 text-center font-display text-lg font-semibold"><span className="sr-only">{tr("Place")}{" "}</span>{r.rank}</span><Avatar name={r.name} percent={playerLevel(r.xp).percent} level={playerLevel(r.xp).level} className="size-12 text-base" small />
      <div className="min-w-0 flex-1"><p className="flex flex-wrap items-center gap-x-2 gap-y-1"><span className="min-w-0 break-words font-medium">{r.name}</span>{you(r)}</p><div aria-hidden className="mt-2 h-2 overflow-hidden rounded-full bg-muted"><div className="h-full rounded-full bg-(--chart)" style={{ width: `${top ? (r.xp / top) * 100 : 0}%` }} /></div></div>
      <p className="shrink-0 text-right"><span className="block font-semibold tabular-nums">{tr("{xp} XP", { xp: r.xp })}</span><span className="text-sm text-muted-foreground">{tr("+{week} in 7 days", { week: r.week })}</span></p></li>)}</ol>}
    {!rows.length && <Empty title={tr("Nobody is listed yet")} />}</div>;
}
