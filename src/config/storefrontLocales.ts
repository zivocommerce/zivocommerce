import { siteConfig } from "@/config/site.config";
import {
  DEFAULT_ENABLED_LOCALES,
  getInstalledLocales,
  getLocaleDefinition,
} from "@/i18n/localeRegistry";

export const STOREFRONT_LOCALES_CONFIG_KEYS = {
  enabled: "site.locales.enabled",
} as const;

export const STOREFRONT_LOCALES_PUBLIC_CONFIG_KEYS = [
  STOREFRONT_LOCALES_CONFIG_KEYS.enabled,
] as const;

/**
 * Default enabled URL locales when SystemConfig is empty or invalid.
 * Always intersected with currently installed locales; defaultLocale forced on.
 */
export function getDefaultEnabledLocales(): string[] {
  const installed = new Set(getInstalledLocales());
  const defaults = DEFAULT_ENABLED_LOCALES.filter((url) => installed.has(url));
  const withDefault = ensureDefaultLocale(defaults);
  return withDefault.length > 0
    ? withDefault
    : ensureDefaultLocale([...installed]);
}

function ensureDefaultLocale(locales: string[]): string[] {
  const defaultLocale = siteConfig.defaultLocale;
  if (!getLocaleDefinition(defaultLocale)) {
    return [...locales];
  }
  if (!locales.includes(defaultLocale)) {
    return [defaultLocale, ...locales];
  }
  return [...locales];
}

/** Sanitize a candidate list to installed URLs; enforce defaultLocale. */
export function sanitizeEnabledLocales(codes: unknown): string[] | null {
  if (!Array.isArray(codes)) return null;
  const installed = new Set(getInstalledLocales());
  const seen = new Set<string>();
  const result: string[] = [];
  for (const code of codes) {
    if (typeof code !== "string") continue;
    const url = code.trim();
    if (!url || !installed.has(url) || seen.has(url)) continue;
    if (!getLocaleDefinition(url)) continue;
    seen.add(url);
    result.push(url);
  }
  if (result.length === 0) return null;
  return ensureDefaultLocale(result);
}

export function parseEnabledLocalesValue(
  value: string | null | undefined,
): string[] | null {
  if (value == null || value.trim() === "") return null;
  try {
    return sanitizeEnabledLocales(JSON.parse(value));
  } catch {
    return null;
  }
}

export function serializeEnabledLocales(locales: string[]): string {
  const sanitized = sanitizeEnabledLocales(locales);
  return JSON.stringify(sanitized ?? getDefaultEnabledLocales());
}

export function mergeEnabledLocales(
  values: Partial<Record<string, string | null | undefined>>,
): string[] {
  return (
    parseEnabledLocalesValue(values[STOREFRONT_LOCALES_CONFIG_KEYS.enabled]) ??
    getDefaultEnabledLocales()
  );
}
