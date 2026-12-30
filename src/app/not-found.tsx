import Link from "@/components/ui/link";
import { Button } from "@/components/ui";
import { useTr } from "#tr";
export default function NotFound() {
  const tr = useTr();
  return <main className="grid min-h-[70dvh] place-items-center p-6 text-center"><div><h1 className="text-3xl font-semibold">{tr("This page does not exist")}</h1><p className="mt-2 text-muted-foreground">{tr("The link may be old, or the item was removed or is not open to you.")}</p><Button asChild className="mt-6"><Link href="/">{tr("Go to the start page")}</Link></Button></div></main>;
}
