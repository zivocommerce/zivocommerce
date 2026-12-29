"use client";

import { useLocale } from "next-intl";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { localeToLang } from "@/i18n/locales";

export function StoreTime({
  value,
  dateOnly = false,
}: {
  value: string;
  dateOnly?: boolean;
}) {
  const { timezone } = useSiteSettings();
  const locale = useLocale();
  const language = locale === "zh" ? "zh" : localeToLang(locale);
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return <>–</>;
  return (
    <time
      dateTime={date.toISOString()}
      title={timezone}
      suppressHydrationWarning
    >
      {dateOnly
        ? date.toLocaleDateString(language, { timeZone: timezone })
        : date.toLocaleString(language, { timeZone: timezone })}
    </time>
  );
}
