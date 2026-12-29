/**
 * Store business timezone helpers (IANA).
 * Math lives in src/lib/kit/siteTimezone.ts.
 */

export {
  SITE_TIMEZONE_CONFIG_KEY,
  DEFAULT_SITE_TIMEZONE,
  isValidIanaTimeZone,
  normalizeSiteTimezone,
  getDateStringInTimeZone,
  addDaysToDateString,
  zonedWallTimeToUtc,
  getZonedDayRange,
  getYesterdayDateStringInTimeZone,
  DAILY_STAT_TTL_DAYS,
  getDailyStatExpiresAtSeconds,
} from "@/lib/kit/siteTimezone";

import {
  DEFAULT_SITE_TIMEZONE,
  normalizeSiteTimezone,
} from "@/lib/kit/siteTimezone";

export type SiteTimezoneOption = {
  value: string;
  /** i18n key under admin.timezone.options.* */
  labelKey: string;
};

/** Curated IANA list for Admin select (common ecommerce regions). */
export const SITE_TIMEZONE_OPTIONS: SiteTimezoneOption[] = [
  { value: "UTC", labelKey: "utc" },
  { value: "Asia/Shanghai", labelKey: "asiaShanghai" },
  { value: "Asia/Tokyo", labelKey: "asiaTokyo" },
  { value: "America/New_York", labelKey: "americaNewYork" },
  { value: "America/Los_Angeles", labelKey: "americaLosAngeles" },
  { value: "Europe/London", labelKey: "europeLondon" },
  { value: "Europe/Paris", labelKey: "europeParis" },
  { value: "Australia/Sydney", labelKey: "australiaSydney" },
];

/** Mutable default for admin date formatting; set from SiteSettingsProvider. */
let defaultAdminTimeZone = DEFAULT_SITE_TIMEZONE;

export function setDefaultAdminTimeZone(timeZone: string) {
  defaultAdminTimeZone = normalizeSiteTimezone(timeZone);
}

export function getDefaultAdminTimeZone(): string {
  return defaultAdminTimeZone;
}
