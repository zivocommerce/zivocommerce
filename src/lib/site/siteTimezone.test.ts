import { afterEach, describe, expect, it } from "vitest";
import {
  DAILY_STAT_TTL_DAYS,
  DEFAULT_SITE_TIMEZONE,
  addDaysToDateString,
  getDailyStatExpiresAtSeconds,
  getDateStringInTimeZone,
  getDefaultAdminTimeZone,
  getYesterdayDateStringInTimeZone,
  getZonedDayRange,
  isValidIanaTimeZone,
  normalizeSiteTimezone,
  setDefaultAdminTimeZone,
  zonedWallTimeToUtc,
} from "./siteTimezone";

describe("isValidIanaTimeZone", () => {
  it("accepts known IANA zones", () => {
    expect(isValidIanaTimeZone("UTC")).toBe(true);
    expect(isValidIanaTimeZone("Asia/Shanghai")).toBe(true);
  });

  it("rejects invalid zones", () => {
    expect(isValidIanaTimeZone("Not/AZone")).toBe(false);
  });
});

describe("normalizeSiteTimezone", () => {
  it("falls back to UTC for empty or invalid values", () => {
    expect(normalizeSiteTimezone(null)).toBe(DEFAULT_SITE_TIMEZONE);
    expect(normalizeSiteTimezone("")).toBe(DEFAULT_SITE_TIMEZONE);
    expect(normalizeSiteTimezone("Fake/Zone")).toBe(DEFAULT_SITE_TIMEZONE);
  });

  it("keeps curated and valid IANA values", () => {
    expect(normalizeSiteTimezone("Asia/Hong_Kong")).toBe("Asia/Hong_Kong");
    expect(normalizeSiteTimezone(" Europe/Paris ")).toBe("Europe/Paris");
  });
});

describe("admin default timezone", () => {
  afterEach(() => {
    setDefaultAdminTimeZone(DEFAULT_SITE_TIMEZONE);
  });

  it("updates and reads the mutable admin default", () => {
    setDefaultAdminTimeZone("Asia/Tokyo");
    expect(getDefaultAdminTimeZone()).toBe("Asia/Tokyo");
  });
});

describe("addDaysToDateString", () => {
  it("adds and subtracts calendar days across month boundaries", () => {
    expect(addDaysToDateString("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDaysToDateString("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("zoned date helpers", () => {
  it("returns the calendar date in the given timezone", () => {
    // 2026-07-27 16:00 UTC = 2026-07-28 00:00 in Asia/Shanghai (UTC+8)
    const utcAfternoon = new Date("2026-07-27T16:00:00.000Z");
    expect(getDateStringInTimeZone(utcAfternoon, "UTC")).toBe("2026-07-27");
    expect(getDateStringInTimeZone(utcAfternoon, "Asia/Shanghai")).toBe(
      "2026-07-28",
    );
  });

  it("builds a half-open UTC range for one Shanghai calendar day", () => {
    const range = getZonedDayRange("2026-07-28", "Asia/Shanghai");
    expect(range.date).toBe("2026-07-28");
    expect(range.startIso).toBe("2026-07-27T16:00:00.000Z");
    expect(range.endIso).toBe("2026-07-28T16:00:00.000Z");
  });

  it("converts Shanghai wall time to UTC", () => {
    const utc = zonedWallTimeToUtc(2026, 7, 28, 0, 0, 0, "Asia/Shanghai");
    expect(utc.toISOString()).toBe("2026-07-27T16:00:00.000Z");
  });

  it("returns yesterday in the store timezone", () => {
    const now = new Date("2026-07-28T02:00:00.000Z");
    expect(getYesterdayDateStringInTimeZone(now, "Asia/Shanghai")).toBe(
      "2026-07-27",
    );
  });
});

describe("getDailyStatExpiresAtSeconds", () => {
  it("is 120 days after the store day ends", () => {
    const { endIso } = getZonedDayRange("2026-07-27", "UTC");
    const expected =
      Math.floor(new Date(endIso).getTime() / 1000) +
      DAILY_STAT_TTL_DAYS * 24 * 60 * 60;
    expect(getDailyStatExpiresAtSeconds("2026-07-27", "UTC")).toBe(expected);
    expect(DAILY_STAT_TTL_DAYS).toBe(120);
  });
});
