/**
 * Store business timezone helpers (IANA).
 * Keep math in sync with src/lib/site/siteTimezone.ts
 */

export const SITE_TIMEZONE_CONFIG_KEY = "site.timezone";
export const DEFAULT_SITE_TIMEZONE = "UTC";

export function isValidIanaTimeZone(timeZone: string): boolean {
  try {
    Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

export function normalizeSiteTimezone(
  value: string | null | undefined,
): string {
  const trimmed = value?.trim();
  if (!trimmed) return DEFAULT_SITE_TIMEZONE;
  if (isValidIanaTimeZone(trimmed)) {
    return trimmed;
  }
  return DEFAULT_SITE_TIMEZONE;
}

type ZonedParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function getZonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);

  const read = (type: Intl.DateTimeFormatPartTypes) => {
    const value = parts.find((part) => part.type === type)?.value;
    return value ? Number(value) : 0;
  };

  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
    second: read("second"),
  };
}

export function getDateStringInTimeZone(
  date: Date = new Date(),
  timeZone: string = DEFAULT_SITE_TIMEZONE,
): string {
  const tz = normalizeSiteTimezone(timeZone);
  const parts = getZonedParts(date, tz);
  return [
    String(parts.year).padStart(4, "0"),
    String(parts.month).padStart(2, "0"),
    String(parts.day).padStart(2, "0"),
  ].join("-");
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [year, month, day] = dateStr.split("-").map(Number);
  const utc = new Date(Date.UTC(year, month - 1, day + days));
  return utc.toISOString().slice(0, 10);
}

export function zonedWallTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date {
  const tz = normalizeSiteTimezone(timeZone);
  let utcMillis = Date.UTC(year, month - 1, day, hour, minute, second);

  for (let i = 0; i < 3; i += 1) {
    const parts = getZonedParts(new Date(utcMillis), tz);
    const asUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    const wanted = Date.UTC(year, month - 1, day, hour, minute, second);
    utcMillis += wanted - asUtc;
  }

  return new Date(utcMillis);
}

export function getZonedDayRange(
  dateStr: string,
  timeZone: string = DEFAULT_SITE_TIMEZONE,
): { date: string; startIso: string; endIso: string } {
  const tz = normalizeSiteTimezone(timeZone);
  const [year, month, day] = dateStr.split("-").map(Number);
  const start = zonedWallTimeToUtc(year, month, day, 0, 0, 0, tz);
  const next = addDaysToDateString(dateStr, 1);
  const [ny, nm, nd] = next.split("-").map(Number);
  const end = zonedWallTimeToUtc(ny, nm, nd, 0, 0, 0, tz);
  return {
    date: dateStr,
    startIso: start.toISOString(),
    endIso: end.toISOString(),
  };
}

export function getYesterdayDateStringInTimeZone(
  now: Date = new Date(),
  timeZone: string = DEFAULT_SITE_TIMEZONE,
): string {
  return addDaysToDateString(getDateStringInTimeZone(now, timeZone), -1);
}

/** Retention for PromotionDailyStat rows (TTL). */
export const DAILY_STAT_TTL_DAYS = 120;

/**
 * Unix seconds for TTL: end of the store calendar day + ttlDays.
 * Keep in sync with src/lib/site/siteTimezone.ts
 */
export function getDailyStatExpiresAtSeconds(
  dateStr: string,
  timeZone: string = DEFAULT_SITE_TIMEZONE,
  ttlDays: number = DAILY_STAT_TTL_DAYS,
): number {
  const { endIso } = getZonedDayRange(dateStr, timeZone);
  return Math.floor(new Date(endIso).getTime() / 1000) + ttlDays * 24 * 60 * 60;
}
