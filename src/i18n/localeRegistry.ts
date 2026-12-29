import { siteConfig } from "@/config/site.config";
import {
  LOCALE_DEFINITIONS as SHARED_LOCALE_DEFINITIONS,
  PRIMARY_LANGUAGE,
  type LocaleDefinition,
} from "@/lib/kit/localeConfig";

/**
 * Locale identity registry over `src/lib/kit/localeConfig.ts`.
 *
 * URL / path segment = `url`
 * JSON keys, hreflang, blog.language = `lang`
 */
export type { LocaleDefinition };

export {
  FALLBACK_LANGUAGES,
  buildLanguageChain,
  languageChain,
  pickByLanguage,
} from "@/lib/kit/localeConfig";

/** Known locale definitions (superset). Installed = siteConfig.locales. */
export const LOCALE_DEFINITIONS: readonly LocaleDefinition[] =
  SHARED_LOCALE_DEFINITIONS;

const DEF_BY_URL = new Map(LOCALE_DEFINITIONS.map((d) => [d.url, d]));
const DEF_BY_LANG = new Map(LOCALE_DEFINITIONS.map((d) => [d.lang, d]));

/** Default when SystemConfig has no/invalid enabled list. Primary locale only. */
export const DEFAULT_ENABLED_LOCALES = [siteConfig.defaultLocale] as const;

export function getLocaleDefinition(url: string): LocaleDefinition | undefined {
  return DEF_BY_URL.get(url);
}

export function getInstalledLocales(): readonly string[] {
  return siteConfig.locales;
}

export function getInstalledLocaleDefinitions(): LocaleDefinition[] {
  return getInstalledLocales()
    .map((url) => DEF_BY_URL.get(url))
    .filter((d): d is LocaleDefinition => Boolean(d));
}

/** Installed BCP-47 / content lang codes (BlogPost.language, JSON keys…). */
export function getInstalledLanguageCodes(): string[] {
  return getInstalledLocaleDefinitions().map((d) => d.lang);
}

/** All known content lang codes. */
export function getKnownLanguageCodes(): string[] {
  return LOCALE_DEFINITIONS.map((d) => d.lang);
}

/** URL locale → lang code map for all known definitions (not only installed). */
export const LOCALE_MAP: Record<string, string> = Object.fromEntries(
  LOCALE_DEFINITIONS.map((d) => [d.url, d.lang]),
);

/** lang code → URL locale */
export const LANG_TO_LOCALE: Record<string, string> = Object.fromEntries(
  LOCALE_DEFINITIONS.map((d) => [d.lang, d.url]),
);

/** Escape-safe alternation for middleware path regexes from installed locales. */
export function getInstalledLocalePathPattern(): string {
  return getInstalledLocales()
    .map((locale) => locale.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|");
}

/**
 * Accept-Language primary tag → preferred URL locale.
 * All Chinese language tags use the Simplified Chinese storefront.
 */
export function getAcceptLanguagePrimaryMap(): Record<string, string> {
  const map: Record<string, string> = {};
  for (const def of LOCALE_DEFINITIONS) {
    const primary = def.lang.toLowerCase().split("-")[0];
    // Prefer first definition for a primary tag.
    if (map[primary] == null) {
      map[primary] = def.url;
    }
  }
  return map;
}

export function localeToLang(locale: string): string {
  return LOCALE_MAP[locale] ?? PRIMARY_LANGUAGE;
}

export function langToLocale(lang: string): string {
  return LANG_TO_LOCALE[lang] ?? siteConfig.defaultLocale;
}

/** Content lang of `siteConfig.defaultLocale` (`cn` → `zh`); used when the language is unknown. */
export function getPrimaryContentLanguage(): string {
  return PRIMARY_LANGUAGE;
}

/** Display name of the primary storefront language. */
export function getPrimaryLanguageName(): string {
  return getLocaleDefinition(siteConfig.defaultLocale)?.name ?? "English";
}

export function getDefinitionByLang(
  lang: string,
): LocaleDefinition | undefined {
  return DEF_BY_LANG.get(lang);
}

/** Installed URL locales — use for analytics path parsing. */
export function getAnalyticsLocales(): readonly string[] {
  // Include the full known URL set so analytics stays correct
  // even when a locale is installed but currently disabled.
  return LOCALE_DEFINITIONS.map((d) => d.url);
}
