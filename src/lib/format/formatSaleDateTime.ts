import { localeToLang } from "@/i18n/locales";

/** Stable locale for Intl (URL locale cn/jp/kr → zh/ja/ko). */
export function intlLocaleFromUrlLocale(locale: string): string {
  return localeToLang(locale);
}

export function formatSaleDateTime(
  iso: string | null | undefined,
  locale: string,
): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat(intlLocaleFromUrlLocale(locale), {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}
