import {
  LOCALE_DEFINITIONS,
  getPrimaryContentLanguage,
} from "@/i18n/localeRegistry";

/**
 * Content languages the storefront may fall back to.
 * Null until a layout or locale provider publishes the enabled URL locales.
 */
let published: ReadonlySet<string> | null = null;

/** Remember which content languages are on, so text fallback can skip the rest. */
export function publishEnabledContentLanguages(
  urlLocales: readonly string[],
): void {
  const wanted = new Set(
    urlLocales.map((value) => value.trim()).filter(Boolean),
  );
  const codes: string[] = [];
  for (const definition of LOCALE_DEFINITIONS) {
    if (!wanted.has(definition.url) && !wanted.has(definition.lang)) continue;
    if (!codes.includes(definition.lang)) codes.push(definition.lang);
  }
  const primary = getPrimaryContentLanguage();
  if (!codes.includes(primary)) codes.unshift(primary);
  published = new Set(codes);
}

export function getEnabledContentLanguageSet(): ReadonlySet<string> | null {
  return published;
}

export function resetEnabledContentLanguages(): void {
  published = null;
}
