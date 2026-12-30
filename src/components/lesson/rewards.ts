import { toast } from "sonner";
import type { Tr } from "@/lib/i18n/core";
import { XP_LABELS, type XpReason } from "@/features/gamification/rules";
/** Shows what an activity earned. Nothing is shown when nothing new was awarded. */
export function showRewards(r: { awards: { reason: XpReason; amount: number }[]; achievements: { id: string; title: string }[] }, tr: Tr) {
  const sum = r.awards.reduce((s, a) => s + a.amount, 0);
  if (sum) toast.success(`+${sum} XP`, { description: r.awards.map((a) => `${tr(XP_LABELS[a.reason])} +${a.amount}`).join(", ") });
  for (const a of r.achievements) toast.success(tr("Badge earned: {title}", { title: tr(a.title) }), { duration: 8000 });
}
