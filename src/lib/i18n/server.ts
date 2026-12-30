import "server-only";
import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { isLocale, type Locale, LOCALE_COOKIE, preferredLocale, type Tr, translator } from "./core";
import { content } from "./km/content";
import { sentences } from "./km/sentences";
import { ui } from "./km/ui";

const messages = { texts: ui, sentences };
const uiTr = { en: translator(null), km: translator(messages) }, contentTr = { en: translator(null), km: translator({ texts: content, sentences: content }) };
/** The choice from the menu, otherwise the language of the browser. */
export const getLocale = cache(async (): Promise<Locale> => {
  try {
    const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
    return isLocale(chosen) ? chosen : preferredLocale((await headers()).get("accept-language"));
  } catch (e) {
    // Tests and scripts call services without a request.
    if (e instanceof Error && e.message.includes("outside a request scope")) return "en";
    throw e;
  }
});
export const getMessages = async () => ((await getLocale()) === "km" ? messages : null);
/** Pages for teachers and administrators stay in English. `requirePage` sets this before the page draws anything. */
const request = cache(() => ({ staff: false }));
export const keepEnglish = () => { request().staff = true; };
const known = cache(async (): Promise<Tr> => uiTr[await getLocale()]), english = Promise.resolve(uiTr.en);
/** Translates the interface in async server components. Other components use `useTr`. */
export const getTr = (): Promise<Tr> => (request().staff ? english : known());
/** Translates lessons and missions from the database. Text that a teacher wrote or changed stays as it is. */
export const getContentTr = cache(async (): Promise<Tr> => contentTr[await getLocale()]);
export async function pageMeta(title: string, description?: string): Promise<Metadata> {
  const tr = await getTr();
  return { title: tr(title), ...(description ? { description: tr(description) } : {}) };
}
