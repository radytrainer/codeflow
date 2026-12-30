"use client";
import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { MotionConfig } from "framer-motion";
import { Toaster } from "sonner";
import type { Locale, Messages } from "@/lib/i18n/core";
import { LanguageProvider } from "@/lib/i18n/provider";
export const Providers = ({ locale, messages, children }: { locale: Locale; messages: Messages | null; children: ReactNode }) => <LanguageProvider locale={locale} messages={messages}><ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange><MotionConfig reducedMotion="user">{children}</MotionConfig><Toaster position="top-center" richColors closeButton /></ThemeProvider></LanguageProvider>;
