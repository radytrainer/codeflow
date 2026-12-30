"use client";
import { useEffect } from "react";
import { Button } from "@/components/ui";
import { useTr } from "#tr";
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const tr = useTr();
  useEffect(() => console.error(error), [error]);
  return <div className="grid min-h-[60dvh] place-items-center p-6 text-center"><div><h1 className="text-2xl font-semibold">{tr("This page could not be loaded")}</h1><p className="mt-2 text-muted-foreground">{tr("The server may be restarting, or the database is not reachable. Your saved work is not affected.")}</p><Button className="mt-6" onClick={reset}>{tr("Try again")}</Button></div></div>;
}
