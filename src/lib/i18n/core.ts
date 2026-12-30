/** English text is the key of every translation, so a missing translation shows English and never breaks a page. */
export type Locale = "en" | "km";
/** `texts` are the words of the interface and the lessons. `sentences` are messages that can already contain values when they arrive. */
export interface Messages { texts: Record<string, string>; sentences: Record<string, string> }
export type Vars = Record<string, string | number>;
export type Tr = (text: string, vars?: Vars) => string;
export const LOCALE_COOKIE = "codeflow_locale";
export const LOCALES: { id: Locale; name: string }[] = [{ id: "en", name: "English" }, { id: "km", name: "ខ្មែរ" }];
export const isLocale = (v: unknown): v is Locale => v === "en" || v === "km";

/** The first language of the browser that we support, by its order of preference. */
export function preferredLocale(header: string | null | undefined): Locale {
  const wanted = (header ?? "").split(",").map((part) => { const [tag, ...rest] = part.trim().toLowerCase().split(";"), q = rest.find((r) => r.trim().startsWith("q=")); return { tag: tag.split("-")[0], q: q ? Number(q.trim().slice(2)) || 0 : 1 }; });
  return wanted.filter((w) => w.q > 0).sort((a, b) => b.q - a.q).map((w) => w.tag).find(isLocale) ?? "en";
}
/** "Continue§button" is the word "Continue" on a button. The part after § only tells two meanings apart and is never shown. */
const plain = (text: string) => text.split("§")[0];
const put = (text: string, vars?: Vars) => (vars ? text.replace(/\{(\w+)\}/g, (all, name: string) => (name in vars ? String(vars[name]) : all)) : text);

interface Pattern { test: RegExp; names: string[]; to: string; assigns: boolean }
/** `x = 5` is code from the program of the student. Only "{v} = ..." patterns may change it. */
const ASSIGNS = /^\w+(\[.*?\])* = /;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Turns "{a} was {b}." into a pattern, so sentences that already contain values can be recognised. */
function compile(sentences: Messages["sentences"]): Pattern[] {
  // Sentences that begin with fixed words are the safest match, then the ones with the most fixed words.
  const size = (k: string) => k.replace(/\{\w+\}/g, "").length + (k.startsWith("{") ? 0 : 1000);
  return Object.keys(sentences).filter((k) => /\{\w+\}/.test(k)).sort((a, b) => size(b) - size(a)).map((k) => ({
    test: new RegExp(`^${k.split(/(\{\w+\})/).map((p) => (/^\{\w+\}$/.test(p) ? "([\\s\\S]+?)" : escape(p))).join("")}$`), names: [...k.matchAll(/\{(\w+)\}/g)].map((m) => m[1]), to: sentences[k], assigns: k.startsWith("{v} = "),
  }));
}
/**
 * `tr("Hello {name}", { name })` translates a known text. `tr(message)` also understands finished sentences
 * from the engine or the server. A value whose name starts with a capital letter is translated as well.
 */
export function translator(messages: Messages | null): Tr {
  if (!messages) return (text, vars) => put(plain(text), vars);
  const { texts, sentences: known } = messages, exact = (text: string) => (Object.hasOwn(texts, text) ? texts[text] : Object.hasOwn(known, text) ? known[text] : undefined);
  let patterns: Pattern[] | undefined;
  const seen = new Map<string, string>();
  const find = (text: string): string | undefined => {
    const same = exact(text), code = ASSIGNS.test(text);
    if (same !== undefined) return same;
    for (const p of (patterns ??= compile(known))) {
      if (code && !p.assigns) continue;
      const m = p.test.exec(text);
      if (m) return put(p.to, Object.fromEntries(p.names.map((n, i) => [n, /^[A-Z]/.test(n) ? tr(m[i + 1]) : m[i + 1]])));
    }
    return undefined;
  };
  /** Some messages are several known sentences in a row. */
  const sentences = (text: string) => {
    const parts = text.split(/(?<=[.?!:])\s+/);
    if (parts.length < 2 || ASSIGNS.test(text)) return undefined;
    for (let n = parts.length - 1; n > 0; n--) { const first = find(parts.slice(0, n).join(" ")); if (first) return `${first} ${tr(parts.slice(n).join(" "))}`; }
    return undefined;
  };
  const tr: Tr = (text, vars) => {
    if (vars) return put(exact(text) ?? plain(text), vars);
    if (!/[A-Za-z]/.test(text)) return text;
    let out = seen.get(text);
    if (out === undefined) { out = find(text) ?? sentences(text) ?? plain(text); if (seen.size > 3000) seen.clear(); seen.set(text, out); }
    return out;
  };
  return tr;
}
