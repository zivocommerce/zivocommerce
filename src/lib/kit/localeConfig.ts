/**
 * Shared storefront locale settings.
 * `siteConfig.locales` / `siteConfig.defaultLocale` read the values below.
 *
 * URL segments may differ from BCP-47 lang codes (cn→zh, jp→ja,
 * kr→ko). Freeze these; new locales MUST be 1:1 (url === lang).
 */
export type LocaleDefinition = {
  url: string;
  lang: string;
  name: string;
  flag: string;
};

/** Known locale definitions (superset of the installed list). */
export const LOCALE_DEFINITIONS = [
  { url: "en", lang: "en", name: "English", flag: "🇺🇸" },
  { url: "cn", lang: "zh", name: "简体中文", flag: "🇨🇳" },
  { url: "jp", lang: "ja", name: "日本語", flag: "🇯🇵" },
  { url: "kr", lang: "ko", name: "한국어", flag: "🇰🇷" },
] as const satisfies readonly LocaleDefinition[];

export type KnownLocale = (typeof LOCALE_DEFINITIONS)[number]["url"];
export type KnownLanguage = (typeof LOCALE_DEFINITIONS)[number]["lang"];

/** Installed URL locales. Each needs shop/bill message packs (`frontendMessageCatalog`). */
export const INSTALLED_LOCALES = [
  "en",
  "cn",
  "jp",
  "kr",
] as const satisfies readonly KnownLocale[];

export type InstalledLocale = (typeof INSTALLED_LOCALES)[number];

/**
 * Primary storefront locale. `/` shows it without a prefix, and it is used
 * whenever the shopper's language is unknown (no URL, profile or order language).
 */
export const DEFAULT_URL_LOCALE: InstalledLocale = "en";

/**
 * Content langs tried, in order, when the requested language has no
 * translation; the primary language comes after them. Each must have complete
 * shop/bill and order-email packs (enforced by tests).
 */
export const FALLBACK_LANGUAGES: readonly KnownLanguage[] = ["en"];

const LANG_BY_URL = new Map<string, string>(
  LOCALE_DEFINITIONS.map((d) => [d.url, d.lang]),
);

/** URL locale → content lang (`cn` → `zh`); undefined when unknown. */
export function urlLocaleToLang(url: string): string | undefined {
  return LANG_BY_URL.get(url);
}

/** Content lang of `DEFAULT_URL_LOCALE` (`cn` → `zh`). */
export const PRIMARY_LANGUAGE: string =
  LANG_BY_URL.get(DEFAULT_URL_LOCALE) ?? DEFAULT_URL_LOCALE;

/** Requested langs, then the fallback langs, then the primary lang (deduped). */
export function buildLanguageChain(
  preferred: ReadonlyArray<string | null | undefined>,
  fallbacks: readonly string[],
  primary: string,
): string[] {
  const chain: string[] = [];
  for (const lang of [...preferred, ...fallbacks, primary]) {
    if (lang && !chain.includes(lang)) chain.push(lang);
  }
  return chain;
}

export function languageChain(
  ...preferred: Array<string | null | undefined>
): string[] {
  return buildLanguageChain(preferred, FALLBACK_LANGUAGES, PRIMARY_LANGUAGE);
}

/** First entry along `languageChain`; every catalog ships English as the floor. */
export function pickByLanguage<T>(
  table: Readonly<Record<string, T>>,
  ...preferred: Array<string | null | undefined>
): T {
  for (const lang of languageChain(...preferred)) {
    const value = table[lang];
    if (value != null) return value;
  }
  return table.en;
}
