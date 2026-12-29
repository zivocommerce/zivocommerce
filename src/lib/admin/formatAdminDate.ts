import {
  type AdminUiLang,
  adminUiLangToBcp47,
  DEFAULT_ADMIN_UI_LANG,
} from "./adminUiLocale";
import {
  getDefaultAdminTimeZone,
  normalizeSiteTimezone,
} from "@/lib/site/siteTimezone";

/**
 * Node and Chromium disagree on spaces in zh-TW dates. Strip spaces next to
 * Han characters so SSR and hydration match. Leave Latin formats alone.
 */
export function joinIntlDateParts(parts: Intl.DateTimeFormatPart[]): string {
  const raw = parts.map((part) => part.value).join("");
  if (!/\p{Script=Han}/u.test(raw)) {
    return raw;
  }
  return raw
    .replace(/(\p{Script=Han})\s+/gu, "$1")
    .replace(/\s+(\p{Script=Han})/gu, "$1");
}

/**
 * Admin-only date formatting in the store business timezone.
 * Storefront must not use this — keep customer-facing clocks on their own theme rules.
 */
export function formatAdminDate(
  value: string | number | Date | null | undefined,
  lang: AdminUiLang = DEFAULT_ADMIN_UI_LANG,
  options?: Intl.DateTimeFormatOptions,
): string {
  if (value == null || value === "") return "-";
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat(adminUiLangToBcp47(lang), {
    timeZone: getDefaultAdminTimeZone(),
    ...(options ?? {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
  }).format(date);
}

export function formatAdminToday(
  lang: AdminUiLang = DEFAULT_ADMIN_UI_LANG,
  timeZone: string = getDefaultAdminTimeZone(),
): {
  label: string;
  shortLabel: string;
  dateTime: string;
} {
  const date = new Date();
  const tz = normalizeSiteTimezone(timeZone);
  const bcp47 = adminUiLangToBcp47(lang);
  const dateTime = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

  return {
    dateTime,
    label: joinIntlDateParts(
      new Intl.DateTimeFormat(bcp47, {
        timeZone: tz,
        year: "numeric",
        month: "long",
        day: "numeric",
        weekday: "short",
      }).formatToParts(date),
    ),
    shortLabel: joinIntlDateParts(
      new Intl.DateTimeFormat(bcp47, {
        timeZone: tz,
        month: "numeric",
        day: "numeric",
        weekday: "short",
      }).formatToParts(date),
    ),
  };
}
