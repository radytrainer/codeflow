"use client";
import { Languages } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui";
import { LOCALE_COOKIE, type Locale } from "@/lib/i18n/core";
import { useLocale } from "#tr";
/** Written in the language it switches to, so the reader who needs it can always find it. */
const TO: Record<Locale, { to: Locale; name: string; short: string; label: string }> = {
  en: { to: "km", name: "ខ្មែរ", short: "ខ្មែរ", label: "ប្តូរទៅភាសាខ្មែរ" }, km: { to: "en", name: "English", short: "EN", label: "Switch to English" },
};
export function LanguageSwitch({ short }: { short?: boolean }) {
  const { to, name, short: small, label } = TO[useLocale()], router = useRouter(), [busy, start] = useTransition();
  const change = () => { document.cookie = `${LOCALE_COOKIE}=${to}; path=/; max-age=31536000; samesite=lax`; start(() => router.refresh()); };
  return <Button variant="ghost" size={short ? "icon" : "sm"} lang={to} aria-label={label} title={label} data-language={to} disabled={busy} onClick={change} className={short ? "text-xs" : "px-2"}>{!short && <Languages aria-hidden />}{short ? small : name}</Button>;
}
