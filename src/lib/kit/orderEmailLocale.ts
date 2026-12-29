import {
  DEFAULT_URL_LOCALE,
  INSTALLED_LOCALES,
  LOCALE_DEFINITIONS,
} from "./localeConfig";

/**
 * Order-email language picker.
 *
 * Checkout stores installed storefront URL locales; profile
 * `preferredLanguage` uses lang codes (zh/ja/ko). Both collapse to an
 * installed URL locale so templates and guest links match.
 */
const INSTALLED = new Set<string>(INSTALLED_LOCALES);

const URL_BY_LANG = new Map<string, string>(
  LOCALE_DEFINITIONS.filter((d) => INSTALLED.has(d.url)).map((d) => [
    d.lang.toLowerCase(),
    d.url,
  ]),
);

function normalizeLocaleHint(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined;
  const raw = value.trim();
  if (!raw) return undefined;
  const lower = raw.toLowerCase().replace(/_/g, "-");
  if (INSTALLED.has(lower)) return lower;
  const url = URL_BY_LANG.get(lower);
  if (url) return url;
  if (lower.startsWith("zh-")) return "cn";
  return undefined;
}

/**
 * First usable locale wins. Typical order:
 * checkout `order.locale` → profile.preferredLanguage → profile.locale.
 */
export function resolveOrderEmailLocale(...hints: unknown[]): string {
  for (const hint of hints) {
    const normalized = normalizeLocaleHint(hint);
    if (normalized) return normalized;
  }
  return DEFAULT_URL_LOCALE;
}
