import { localizedPath } from "@/i18n/localizedPath";

/** Persist to DB: normalize to a relative path */
export function normalizeBannerUrl(path: string): string | undefined {
  const trimmed = path.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return trimmed;
  }
  return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
}

/** Front-end navigation: prepend locale prefix to relative paths (omit for default). */
export function resolveBannerUrl(
  url: string | null | undefined,
  locale: string,
): string | undefined {
  if (!url) return undefined;
  if (url.startsWith("http://") || url.startsWith("https://")) {
    return url;
  }
  const path = url.startsWith("/") ? url : `/${url}`;
  return localizedPath(locale, path);
}
