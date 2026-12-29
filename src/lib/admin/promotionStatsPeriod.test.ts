import { describe, expect, it } from "vitest";
import type { PromotionDailyStat } from "./fetchAnalytics";
import {
  countCalendarDaysInPeriod,
  countDistinctStatDatesInPeriod,
  getPeriodBounds,
  rollupPromotionStatsForPeriod,
} from "./promotionStatsPeriod";

function overallRow(
  date: string,
  uniqueVisitors: number,
  pageViews: number,
): PromotionDailyStat {
  return {
    statKey: `${date}#OVERALL#ALL`,
    date,
    dimension: "OVERALL",
    dimensionValue: "ALL",
    uniqueVisitors,
    pageViews,
    productViews: 0,
    blogViews: 0,
    searches: 0,
    addToCarts: 0,
    checkoutStarts: 0,
    externalClicks: 0,
  } as PromotionDailyStat;
}

describe("getPeriodBounds week", () => {
  it("uses ISO Monday–Sunday UTC for 2026-08-10", () => {
    expect(getPeriodBounds("2026-08-10", "week")).toEqual({
      key: "2026-W33",
      label: "2026-08-10 ~ 2026-08-16",
      startDate: "2026-08-10",
      endDate: "2026-08-16",
    });
  });
});

describe("rollupPromotionStatsForPeriod", () => {
  it("sums multiple daily OVERALL rows inside a week", () => {
    const period = getPeriodBounds("2026-08-10", "week");
    const rolled = rollupPromotionStatsForPeriod(
      [
        overallRow("2026-08-10", 10, 11),
        overallRow("2026-08-11", 3, 5),
        overallRow("2026-08-09", 99, 99), // previous week — excluded
      ],
      period,
      "week",
    );

    const overall = rolled.find(
      (row) => row.dimension === "OVERALL" && row.dimensionValue === "ALL",
    );
    expect(overall).toMatchObject({
      uniqueVisitors: 13,
      pageViews: 16,
      dayCount: 2,
      uniqueVisitorsApproximate: true,
      date: "2026-08-10 ~ 2026-08-16",
    });
  });

  it("equals a single day when only one daily row exists in the week", () => {
    const period = getPeriodBounds("2026-08-10", "week");
    const rolled = rollupPromotionStatsForPeriod(
      [overallRow("2026-08-10", 10, 11)],
      period,
      "week",
    );
    expect(rolled[0]).toMatchObject({
      uniqueVisitors: 10,
      pageViews: 11,
      dayCount: 1,
    });
    expect(
      countDistinctStatDatesInPeriod(
        [overallRow("2026-08-10", 10, 11)],
        period,
      ),
    ).toBe(1);
    expect(countCalendarDaysInPeriod(period)).toBe(7);
  });
});
