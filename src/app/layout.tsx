import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/layout/providers";
import { getLocale, getMessages, getTr } from "@/lib/i18n/server";
import "./globals.css";
export async function generateMetadata(): Promise<Metadata> {
  const tr = await getTr();
  return { title: { default: tr("CodeFlow: learn programming logic with flowcharts"), template: "%s | CodeFlow" }, description: tr("Build flowcharts, see the Python and JavaScript they become, and step through every instruction.") };
}
export const viewport: Viewport = { themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f4f6f4" }, { media: "(prefers-color-scheme: dark)", color: "#0f1512" }] };
export default async function RootLayout({ children }: { children: ReactNode }) {
  const [locale, messages] = await Promise.all([getLocale(), getMessages()]);
  return <html lang={locale} suppressHydrationWarning><body><Providers locale={locale} messages={messages}>{children}</Providers></body></html>;
}
