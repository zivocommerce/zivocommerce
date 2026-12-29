import { siteConfig } from "@/config/site.config";
import { DEFAULT_URL_LOCALE, localizedPath } from "@/lib/kit/localizedPath";

export { DEFAULT_URL_LOCALE, localizedPath };

const URL_LOCALES = new Set<string>(siteConfig.locales);

/**
 * Resolve the storefront URL locale from a pathname when
 * `localePrefix` is `as-needed` (default locale has no prefix).
 */
export function storefrontLocaleFromPathname(pathname: string): string {
  const first = pathname.split("/").filter(Boolean)[0];
  if (first && URL_LOCALES.has(first)) return first;
  return DEFAULT_URL_LOCALE;
}
