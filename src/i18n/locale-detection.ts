/**
 * Edge-safe locale detection.
 * Keep imports light — used from middleware.
 */
import { getAcceptLanguagePrimaryMap } from "@/i18n/localeRegistry";

const PRIMARY_TO_URL = getAcceptLanguagePrimaryMap();

/** Positive match only. Unknown tags return null so they are not treated as English. */
function localeFromLanguageTag(lang: string): string | null {
  const fullLang = lang.toLowerCase().replace(/_/g, "-");

  const langCode = fullLang.split("-")[0];
  if (!langCode) return null;
  return PRIMARY_TO_URL[langCode] ?? null;
}

/**
 * First enabled storefront locale implied by browser language tags.
 * Returns null when that locale is already the current URL, or when no tag
 * positively matches an enabled locale.
 */
export function suggestStorefrontLocale(
  tags: readonly string[],
  currentLocale: string,
  enabledLocales: readonly string[],
): string | null {
  const enabled = new Set(enabledLocales);
  for (const tag of tags) {
    const locale = localeFromLanguageTag(tag);
    if (!locale || !enabled.has(locale)) continue;
    if (locale === currentLocale) return null;
    return locale;
  }
  return null;
}
