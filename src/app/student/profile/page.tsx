import { Flame, Medal as MedalIcon, Star, Users, Zap } from "lucide-react";
import { Medal } from "@/components/dashboard/achievements";
import { nextStep } from "@/components/dashboard/level-path";
import { Avatar } from "@/components/dashboard/player";
import { AccountForm, JoinClass } from "@/components/dashboard/student-forms";
import { WorldScene } from "@/components/dashboard/world-scene";
import { date } from "@/components/mission/labels";
import { Card } from "@/components/ui";
import Link from "@/components/ui/link";
import { playerLevel } from "@/features/gamification/rules";
import { getAchievements } from "@/features/gamification/service";
import { getLearningPath } from "@/features/learning/service";
import { db } from "@/lib/database/client";
import { requirePage } from "@/lib/server/session";
import { getTr, pageMeta } from "@/lib/i18n/server";
export const generateMetadata = () => pageMeta("Profile");
export default async function Profile() {
  const tr = await getTr();
  const s = await requirePage("STUDENT"), [u, path, badges] = await Promise.all([db.user.findUniqueOrThrow({ where: { id: s.id }, include: { studentProfile: true, enrollments: { include: { class: { include: { teacher: { select: { name: true } } } } } } } }), getLearningPath(s.id), getAchievements(s.id)]);
  const p = u.studentProfile, xp = playerLevel(p?.xp ?? 0), levels = path[0]?.levels ?? [], here = nextStep(levels)?.level ?? levels.at(-1), earned = badges.filter((b) => b.earnedAt), days = p?.longestStreak ?? 0;
  const stars = path.flatMap((c) => c.levels).flatMap((l) => l.missions).reduce((n, m) => n + m.stars, 0);
  const facts = [[Zap, p?.xp ?? 0, tr("total XP")], [Star, stars, tr(stars === 1 ? "star" : "stars")], [Flame, tr(days === 1 ? "{n} day" : "{n} days", { n: days }), tr("longest streak")], [MedalIcon, tr("{n} of {n2}", { n: earned.length, n2: badges.length }), tr("medals")]] as const;
  return <div className="space-y-6">
    <section aria-label={tr("Player card")} className="overflow-hidden rounded-2xl border bg-card">
      <WorldScene position={here?.position ?? 1} props={[[52, 34], [70, 50], [92, 38]]} className="h-36 sm:h-44">{here && <p className="absolute right-3 top-3 rounded-lg bg-card px-3 py-1.5 text-sm font-medium">{tr("Now in level {position}, {title}", { position: here.position, title: here.title })}</p>}</WorldScene>
      <div className="px-5 pb-6 sm:px-7">
        <div className="flex flex-wrap items-end gap-x-6 gap-y-3"><span className="relative -mt-16 rounded-full bg-card p-2"><Avatar name={u.name} percent={xp.percent} level={xp.level} className="size-32 text-5xl" /></span>
          <div className="min-w-0 flex-1 basis-64 pb-1"><h1 className="break-words text-3xl font-semibold">{u.name}</h1><p className="mt-1 break-words text-sm text-muted-foreground">{tr("Player level {level}, {n} XP to level {n2}", { level: xp.level, n: xp.needed - xp.into, n2: xp.level + 1 })}</p><p className="break-words text-sm text-muted-foreground">{tr("{email}. Member since {n}.", { email: u.email, n: tr(date(u.createdAt)) })}</p></div></div>
        {p?.bio && <p className="mt-4 max-w-[70ch] whitespace-pre-line break-words">{p.bio}</p>}
        <dl className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">{facts.map(([Icon, value, label]) => <div key={label} className="flex items-center gap-3 rounded-xl bg-muted p-3.5"><Icon aria-hidden className="size-6 shrink-0 text-(--star)" /><div className="flex flex-col-reverse"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="font-display text-xl font-semibold leading-tight">{value}</dd></div></div>)}</dl>
        {earned.length > 0 && <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-3" aria-label={tr("Medals")}>{earned.map((b) => <li key={b.id} className="flex items-center gap-2.5 text-sm font-medium"><Medal icon={b.icon} earned />{tr(b.title)}</li>)}</ul>}
      </div></section>
    <div className="grid items-start gap-6 lg:grid-cols-2"><Card><h2 className="mb-4 text-xl font-semibold">{tr("About you")}</h2><AccountForm initial={{ name: u.name, bio: p?.bio }} fields={["name", "bio"]} /></Card>
      <Card><h2 className="mb-3 text-xl font-semibold">{tr("Your classes")}</h2><ul className="mb-5 space-y-2">{u.enrollments.map((e) => <li key={e.classId}><Link href={`/student/leaderboard?class=${e.classId}`} className="flex items-center gap-3 rounded-xl border-2 p-3 transition-colors hover:border-primary"><span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground"><Users className="size-5" /></span><span><span className="block font-medium">{e.class.name}</span><span className="text-sm text-muted-foreground">{tr("with {name}", { name: e.class.teacher.name })}</span></span></Link></li>)}{!u.enrollments.length && <li className="text-sm text-muted-foreground">{tr("You have not joined a class.")}</li>}</ul><JoinClass /></Card></div></div>;
}
