"use client";
import { usePathname } from "next/navigation";
import { createContext, type ReactNode, useEffect, useMemo } from "react";
import { type Locale, type Messages, type Tr, translator } from "./core";

const english = translator(null);
export const LanguageContext = createContext<{ locale: Locale; tr: Tr }>({ locale: "en", tr: english });
let current: Tr = english;
/** For code outside components, such as API errors. Only meaningful in the browser. */
export const browserTr: Tr = (text, vars) => (typeof window === "undefined" ? english : current)(text, vars);
/** Pages for teachers and administrators are in English. */
export const isStaffPath = (path: string) => /^\/(teacher|admin)(\/|$)/.test(path);
export function LanguageProvider({ locale, messages, children }: { locale: Locale; messages: Messages | null; children: ReactNode }) {
  const staff = isStaffPath(usePathname()), known = useMemo(() => translator(messages), [messages]);
  const value = useMemo(() => (staff ? { locale: "en" as const, tr: english } : { locale, tr: known }), [staff, locale, known]);
  useEffect(() => { current = value.tr; }, [value]);
  return <LanguageContext value={value}>{children}</LanguageContext>;
}
