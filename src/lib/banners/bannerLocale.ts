/** Normalize banner language code; empty values are invalid. */
export function normalizeBannerLocale(
  value: string | null | undefined,
): string {
  return value?.trim() ?? "";
}

/** Whether a banner row should appear for the given storefront locale/lang. */
export function bannerMatchesLocale(
  bannerLocale: string | null | undefined,
  storefrontLocale: string,
  contentLang: string,
): boolean {
  const normalized = normalizeBannerLocale(bannerLocale);
  if (!normalized) return false;
  return (
    normalized === storefrontLocale ||
    normalized === contentLang ||
    normalized.toLowerCase() === storefrontLocale.toLowerCase() ||
    normalized.toLowerCase() === contentLang.toLowerCase()
  );
}
