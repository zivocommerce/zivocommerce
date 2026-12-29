import {
  LOCALE_DEFINITIONS,
  getDefinitionByLang,
  getLocaleDefinition,
  type LocaleDefinition,
} from "@/i18n/localeRegistry";

function addLocaleCodes(codes: Set<string>, definition: LocaleDefinition) {
  codes.add(definition.url.toLowerCase());
  codes.add(definition.lang.toLowerCase());
}

// Recognize retired pack keys so imports discard them instead of treating them as product fields.
const KNOWN_IMPORT_LANGUAGE_CODES = new Set<string>([
  "hk",
  "zh-tw",
  "de",
  "fr",
  "es",
  "vn",
  "vi",
]);
for (const definition of LOCALE_DEFINITIONS) {
  addLocaleCodes(KNOWN_IMPORT_LANGUAGE_CODES, definition);
}

/** URL segment or content language this storefront knows (`cn`, `zh`, `ja`). */
export function isKnownImportLanguageCode(code: string): boolean {
  return KNOWN_IMPORT_LANGUAGE_CODES.has(code.trim().toLowerCase());
}

/**
 * Codes accepted for official import when these storefront URL locales are on.
 * Includes both the URL segment (`cn`, `jp`) and the content language (`zh`, `ja`).
 */
export function buildEnabledImportLanguageSet(
  enabledUrlLocales: readonly string[],
): Set<string> {
  const codes = new Set<string>();
  for (const value of enabledUrlLocales) {
    const trimmed = value.trim();
    if (!trimmed) continue;
    const byUrl = getLocaleDefinition(trimmed);
    if (byUrl) {
      addLocaleCodes(codes, byUrl);
      continue;
    }
    const byLang = getDefinitionByLang(trimmed);
    if (byLang) addLocaleCodes(codes, byLang);
  }
  return codes;
}

/** Whether a pack locale / language should be imported for the enabled set. */
export function isEnabledImportLanguage(
  code: string | null | undefined,
  allowed: ReadonlySet<string>,
): boolean {
  const normalized = code?.trim().toLowerCase() ?? "";
  if (!normalized) return false;
  return allowed.has(normalized);
}

/**
 * Drop keys that are known language codes and not enabled.
 * Currency, dimensions, and spec labels are not language codes, so they stay.
 * Returns undefined when the value is a language map and nothing remains.
 */
export function omitDisabledLanguageKeys<T>(
  value: T,
  allowed: ReadonlySet<string>,
): T | undefined {
  if (value == null || typeof value !== "object" || Array.isArray(value)) {
    return value;
  }

  const out: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    if (
      isKnownImportLanguageCode(key) &&
      !isEnabledImportLanguage(key, allowed)
    ) {
      continue;
    }
    out[key] = child;
  }

  return Object.keys(out).length > 0 ? (out as T) : undefined;
}

/** JSON for a localized field after disabled languages are removed. */
export function stringifyEnabledLocalized(
  value: unknown,
  allowed: ReadonlySet<string>,
): string | undefined {
  if (value == null) return undefined;
  const filtered = omitDisabledLanguageKeys(value, allowed);
  if (filtered == null) return undefined;
  if (typeof filtered === "string" && !filtered.trim()) return undefined;
  return JSON.stringify(filtered);
}
