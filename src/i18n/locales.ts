import { siteConfig } from "@/config/site.config";
import { getEnabledContentLanguageSet } from "@/lib/i18n/enabledContentLanguages";
import {
  LOCALE_MAP,
  getInstalledLocaleDefinitions,
  getPrimaryContentLanguage,
  languageChain,
  localeToLang,
} from "@/i18n/localeRegistry";

export {
  LANG_TO_LOCALE,
  LOCALE_MAP,
  localeToLang,
  langToLocale,
  getInstalledLocales,
  getInstalledLocalePathPattern,
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
  DEFAULT_ENABLED_LOCALES,
} from "@/i18n/localeRegistry";

export type LanguageOption = {
  code: string;
  name: string;
  flag: string;
  locale: string;
};

/** Installed storefront languages. Primary locale is first (Admin tabs, pickers). */
export const LANGUAGES: LanguageOption[] = (() => {
  const installed = getInstalledLocaleDefinitions();
  const primaryUrl = siteConfig.defaultLocale;
  const ordered = [
    ...installed.filter((def) => def.url === primaryUrl),
    ...installed.filter((def) => def.url !== primaryUrl),
  ];
  return ordered.map((def) => ({
    code: def.lang,
    name: def.name,
    flag: def.flag,
    locale: def.url,
  }));
})();

export const VALID_LOCALES = Object.keys(LOCALE_MAP);

export const AVAILABLE_LANGUAGE_CODES = new Set(
  LANGUAGES.map((lang) => lang.code),
);

/** Parse Amplify JSON field (string or object) into arbitrary JSON value. */
export function parseJsonField<T = unknown>(value: unknown): T | null {
  if (value == null) return null;
  if (typeof value === "object") return value as T;
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

/** Parse Amplify JSON fields (string or object) into a plain map. */
export function parseLocalizedJson(
  value: unknown,
): Record<string, string> | null {
  if (value == null) return null;

  if (typeof value === "object" && !Array.isArray(value)) {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v != null && typeof v !== "object") out[k] = String(v);
    }
    return Object.keys(out).length > 0 ? out : null;
  }

  if (typeof value !== "string") return null;

  const trimmed = value.trim();
  if (!trimmed) return null;

  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parseLocalizedJson(parsed);
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Requested language, then the fallback chain, then other enabled content languages.
 * Disabled languages are never used as a fallback. Until the enabled set is
 * published, only the fallback chain is used (requested language, then English).
 */
function contentLanguageFallbacks(lang: string): string[] {
  const chain = languageChain(lang);
  const enabled = getEnabledContentLanguageSet();
  if (!enabled) return chain;

  for (const code of enabled) {
    if (!chain.includes(code)) chain.push(code);
  }
  return chain.filter((code) => code === lang || enabled.has(code));
}

/** Pick localized string from JSON name/description fields. */
export function resolveLocalizedText(value: unknown, lang: string): string {
  const map = parseLocalizedJson(value);
  if (!map) return "";
  return getLocalizedText(map, lang);
}

export function resolveLocalizedFromLocale(
  value: unknown,
  locale: string,
): string {
  return resolveLocalizedText(value, localeToLang(locale));
}

const NESTED_LOCALE_KEYS = new Set([
  ...Object.values(LOCALE_MAP),
  ...Object.keys(LOCALE_MAP),
]);

function recordFromUnknown(
  obj: Record<string, unknown>,
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith("__empty_")) continue;
    if (v != null && typeof v !== "object") out[k] = String(v);
  }
  return out;
}

function nestedSpecRecord(value: unknown): Record<string, string> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const record = recordFromUnknown(value as Record<string, unknown>);
  return Object.keys(record).length > 0 ? record : null;
}

/**
 * Variant attributes / specs: flat map or per-locale nested map.
 * e.g. { "Size": "50ml" } or { "en": { "Size": "50ml" }, "de": { "Größe": "50ml" } }
 */
export function resolveLocalizedRecord(
  value: unknown,
  lang: string,
): Record<string, string> {
  if (value == null) return {};

  let obj: Record<string, unknown> | null = null;
  if (typeof value === "object" && !Array.isArray(value)) {
    obj = value as Record<string, unknown>;
  } else if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value) as unknown;
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        obj = parsed as Record<string, unknown>;
      }
    } catch {
      return {};
    }
  }

  if (!obj) return {};

  const localeFallbacks = contentLanguageFallbacks(lang);
  for (const key of localeFallbacks) {
    const record = nestedSpecRecord(obj[key]);
    if (record) return record;
  }

  const flat = recordFromUnknown(obj);
  const looksNested = Object.keys(flat).some((k) => NESTED_LOCALE_KEYS.has(k));
  return looksNested ? {} : flat;
}

export function formatLocalizedRecord(
  value: unknown,
  lang: string,
  separator = ", ",
): string {
  const record = resolveLocalizedRecord(value, lang);
  return Object.entries(record)
    .filter(([k, v]) => k && v.trim())
    .map(([k, v]) => `${k}: ${v}`)
    .join(separator);
}

/**
 * Human-readable variant attributes for admin and order UIs.
 * Nested locale maps or a flat key-value map.
 */
export function formatVariantAttributes(
  value: unknown,
  lang: string = getPrimaryContentLanguage(),
  separator = ", ",
): string {
  return formatLocalizedRecord(value, lang, separator);
}

/**
 * Label for an order/return variantSnapshot: localized attributes, else SKU.
 */
export function resolveVariantSnapshotLabel(
  variantSnapshot: unknown,
  lang: string = getPrimaryContentLanguage(),
  separator = " / ",
): string {
  const snapshot = parseJsonField<Record<string, unknown>>(variantSnapshot);
  if (!snapshot) return "-";
  const label = formatVariantAttributes(snapshot.attributes, lang, separator);
  if (label) return label;
  if (typeof snapshot.sku === "string" && snapshot.sku.trim()) {
    return snapshot.sku.trim();
  }
  return "-";
}

export function getLocalizedText(
  data: Record<string, string> | null | undefined,
  currentLang: string,
): string {
  if (!data) return "";

  for (const key of contentLanguageFallbacks(currentLang)) {
    const value = data[key];
    if (typeof value === "string" && value.trim()) return value;
  }

  return "";
}
