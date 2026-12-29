import { DEFAULT_URL_LOCALE } from "./localeConfig";

/**
 * Next-free locale path helper.
 * Do NOT pass results into next-intl Link / useRouter / redirect —
 * those APIs add the locale prefix themselves.
 */

export { DEFAULT_URL_LOCALE };

/**
 * Build a storefront pathname for the given URL locale.
 * The default locale omits the prefix; every other locale keeps it.
 */
export function localizedPath(locale: string, path: string = "/"): string {
  const raw = path.trim() || "/";
  const normalized =
    raw === "/" ? "/" : `/${raw.replace(/^\/+/, "").replace(/\/+$/, "")}`;

  if (locale === DEFAULT_URL_LOCALE) {
    return normalized;
  }

  if (normalized === "/") {
    return `/${locale}`;
  }

  return `/${locale}${normalized}`;
}
