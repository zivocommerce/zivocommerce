import { describe, expect, it } from "vitest";
import {
  getPromoEndCountdownParts,
  toCoarsePromoCountdown,
} from "./promoEndCountdown";

describe("toCoarsePromoCountdown", () => {
  it("shows days when at least one full day remains", () => {
    const now = new Date("2026-08-14T10:00:00.000Z");
    const parts = getPromoEndCountdownParts("2026-08-21T06:00:00.000Z", now);
    // 6d 20h → 6 days
    expect(toCoarsePromoCountdown(parts)).toEqual({
      expired: false,
      unit: "days",
      value: 6,
    });
  });

  it("shows hours when under one day", () => {
    const now = new Date("2026-08-14T10:00:00.000Z");
    const parts = getPromoEndCountdownParts("2026-08-15T09:40:00.000Z", now);
    // 23h 40m → 23 hours
    expect(toCoarsePromoCountdown(parts)).toEqual({
      expired: false,
      unit: "hours",
      value: 23,
    });
  });

  it("shows minutes when under one hour", () => {
    const now = new Date("2026-08-14T10:00:00.000Z");
    const parts = getPromoEndCountdownParts("2026-08-14T10:46:23.000Z", now);
    expect(toCoarsePromoCountdown(parts)).toEqual({
      expired: false,
      unit: "minutes",
      value: 46,
    });
  });

  it("shows seconds when under one minute", () => {
    const now = new Date("2026-08-14T10:00:00.000Z");
    const parts = getPromoEndCountdownParts("2026-08-14T10:00:45.000Z", now);
    expect(toCoarsePromoCountdown(parts)).toEqual({
      expired: false,
      unit: "seconds",
      value: 45,
    });
  });
});
