import type {
  PromotionDailyStat,
  VisitorSession,
} from "@/lib/admin/fetchAnalytics";
import {
  classifyDeviceCategory,
  parseDeviceLabel,
} from "@/lib/admin/parseDevice";

export type StatsPeriodGranularity = "day" | "week" | "month" | "quarter";

export type StatsPeriodOption = {
  key: string;
  label: string;
  startDate: string;
  endDate: string;
};

export type RolledPromotionStat = {
  statKey: string;
  periodKey: string;
  periodLabel: string;
  /** Display value for the period column (date or range). */
  date: string;
  dimension?: string | null;
  dimensionValue?: string | null;
  pageViews: number;
  productViews: number;
  blogViews: number;
  searches: number;
  addToCarts: number;
  checkoutStarts: number;
  externalClicks: number;
  /** Sum of daily uniques — approximate when granularity !== "day". */
  uniqueVisitors: number;
  uniqueVisitorsApproximate: boolean;
  dayCount: number;
};

function parseUtcDate(dateStr: string): Date {
  const [year, month, day] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatUtcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function lastDayOfUtcMonth(year: number, monthIndex: number): string {
  return formatUtcDate(new Date(Date.UTC(year, monthIndex + 1, 0)));
}

/** ISO week key (UTC) */
export function getIsoWeekKey(dateStr: string): string {
  const date = parseUtcDate(dateStr);
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(
    ((date.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7,
  );
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

export function getPeriodBounds(
  dateStr: string,
  granularity: StatsPeriodGranularity,
): StatsPeriodOption {
  if (granularity === "day") {
    return {
      key: dateStr,
      label: dateStr,
      startDate: dateStr,
      endDate: dateStr,
    };
  }

  const date = parseUtcDate(dateStr);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth();

  if (granularity === "month") {
    const key = `${year}-${String(month + 1).padStart(2, "0")}`;
    return {
      key,
      label: key,
      startDate: `${key}-01`,
      endDate: lastDayOfUtcMonth(year, month),
    };
  }

  if (granularity === "quarter") {
    const quarter = Math.floor(month / 3) + 1;
    const startMonth = (quarter - 1) * 3;
    const endMonth = startMonth + 2;
    const key = `${year}-Q${quarter}`;
    return {
      key,
      label: key,
      startDate: `${year}-${String(startMonth + 1).padStart(2, "0")}-01`,
      endDate: lastDayOfUtcMonth(year, endMonth),
    };
  }

  // week (ISO, Monday–Sunday UTC)
  const day = date.getUTCDay() || 7;
  const monday = parseUtcDate(dateStr);
  monday.setUTCDate(monday.getUTCDate() - (day - 1));
  const sunday = new Date(monday);
  sunday.setUTCDate(monday.getUTCDate() + 6);
  const startDate = formatUtcDate(monday);
  const endDate = formatUtcDate(sunday);
  const key = getIsoWeekKey(dateStr);
  return {
    key,
    label: `${startDate} ~ ${endDate}`,
    startDate,
    endDate,
  };
}

export function collectStatsPeriodOptions(
  stats: Array<Pick<PromotionDailyStat, "date">>,
  granularity: StatsPeriodGranularity,
): StatsPeriodOption[] {
  const byKey = new Map<string, StatsPeriodOption>();

  for (const item of stats) {
    const date = item.date?.trim();
    if (!date) continue;
    const period = getPeriodBounds(date, granularity);
    if (!byKey.has(period.key)) {
      byKey.set(period.key, period);
    }
  }

  return [...byKey.values()].sort((a, b) =>
    b.startDate.localeCompare(a.startDate),
  );
}

function emptyRollup(
  period: StatsPeriodOption,
  dimension: string | null | undefined,
  dimensionValue: string | null | undefined,
  approximate: boolean,
): RolledPromotionStat {
  return {
    statKey: `${period.key}#${dimension ?? ""}#${dimensionValue ?? ""}`,
    periodKey: period.key,
    periodLabel: period.label,
    date: period.label,
    dimension,
    dimensionValue,
    pageViews: 0,
    productViews: 0,
    blogViews: 0,
    searches: 0,
    addToCarts: 0,
    checkoutStarts: 0,
    externalClicks: 0,
    uniqueVisitors: 0,
    uniqueVisitorsApproximate: approximate,
    dayCount: 0,
  };
}

function addCounter(
  target: RolledPromotionStat,
  source: PromotionDailyStat,
): void {
  target.pageViews += source.pageViews ?? 0;
  target.productViews += source.productViews ?? 0;
  target.blogViews += source.blogViews ?? 0;
  target.searches += source.searches ?? 0;
  target.addToCarts += source.addToCarts ?? 0;
  target.checkoutStarts += source.checkoutStarts ?? 0;
  target.externalClicks += source.externalClicks ?? 0;
  target.uniqueVisitors += source.uniqueVisitors ?? 0;
}

const DIMENSION_ORDER: Record<string, number> = {
  OVERALL: 0,
  PRODUCT: 1,
  CATEGORY: 2,
  BRAND: 3,
  TAG: 4,
  SEARCH: 5,
  BLOG: 6,
  CAMPAIGN: 7,
};

export function compareRolledPromotionStats(
  a: RolledPromotionStat,
  b: RolledPromotionStat,
): number {
  const dimA = DIMENSION_ORDER[a.dimension ?? ""] ?? 99;
  const dimB = DIMENSION_ORDER[b.dimension ?? ""] ?? 99;
  if (dimA !== dimB) return dimA - dimB;
  return String(a.dimensionValue ?? "").localeCompare(
    String(b.dimensionValue ?? ""),
    "zh-CN",
  );
}

/** Distinct calendar dates (YYYY-MM-DD) present in stats for the period. */
export function countDistinctStatDatesInPeriod(
  stats: Array<Pick<PromotionDailyStat, "date">>,
  period: Pick<StatsPeriodOption, "startDate" | "endDate">,
): number {
  const dates = new Set<string>();
  for (const item of stats) {
    const date = item.date?.trim();
    if (!date) continue;
    if (date >= period.startDate && date <= period.endDate) {
      dates.add(date);
    }
  }
  return dates.size;
}

/** Inclusive calendar-day span for a period label range. */
export function countCalendarDaysInPeriod(
  period: Pick<StatsPeriodOption, "startDate" | "endDate">,
): number {
  const start = parseUtcDate(period.startDate);
  const end = parseUtcDate(period.endDate);
  return Math.floor((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

/** Roll up daily rows that fall inside the selected period. */
export function rollupPromotionStatsForPeriod(
  stats: PromotionDailyStat[],
  period: StatsPeriodOption,
  granularity: StatsPeriodGranularity,
): RolledPromotionStat[] {
  const approximate = granularity !== "day";
  const inPeriod = stats.filter((item) => {
    const date = item.date?.trim();
    if (!date) return false;
    return date >= period.startDate && date <= period.endDate;
  });

  const byDimension = new Map<string, RolledPromotionStat>();
  const daysByKey = new Map<string, Set<string>>();

  for (const item of inPeriod) {
    const dimKey = `${item.dimension ?? ""}#${item.dimensionValue ?? ""}`;
    let row = byDimension.get(dimKey);
    if (!row) {
      row = emptyRollup(
        period,
        item.dimension,
        item.dimensionValue,
        approximate,
      );
      byDimension.set(dimKey, row);
      daysByKey.set(dimKey, new Set());
    }
    addCounter(row, item);
    if (item.date) {
      daysByKey.get(dimKey)?.add(item.date);
    }
  }

  for (const [dimKey, row] of byDimension) {
    row.dayCount = daysByKey.get(dimKey)?.size ?? 0;
  }

  return [...byDimension.values()].sort(compareRolledPromotionStats);
}

export function getOverallRolledStat(
  rows: RolledPromotionStat[],
  locale: string = "ALL",
): RolledPromotionStat | undefined {
  const dimensionValue = locale || "ALL";
  return rows.find(
    (item) =>
      item.dimension === "OVERALL" && item.dimensionValue === dimensionValue,
  );
}

export type PeriodDeviceUserCounts = {
  mobile: number;
  desktop: number;
  unknown: number;
  total: number;
};

function sessionOverlapsPeriod(
  session: Pick<VisitorSession, "firstSeenAt" | "lastSeenAt">,
  period: Pick<StatsPeriodOption, "startDate" | "endDate">,
): boolean {
  const start = (session.firstSeenAt ?? session.lastSeenAt ?? "").slice(0, 10);
  const end = (session.lastSeenAt ?? session.firstSeenAt ?? "").slice(0, 10);
  if (!start || !end) return false;
  return start <= period.endDate && end >= period.startDate;
}

/** Unique sessions in period, split by mobile vs desktop (from session.device). */
export function countDeviceUsersForPeriod(
  sessions: Array<
    Pick<VisitorSession, "device" | "userAgent" | "firstSeenAt" | "lastSeenAt">
  >,
  period: Pick<StatsPeriodOption, "startDate" | "endDate">,
): PeriodDeviceUserCounts {
  let mobile = 0;
  let desktop = 0;
  let unknown = 0;

  for (const session of sessions) {
    if (!sessionOverlapsPeriod(session, period)) continue;
    const label =
      session.device?.trim() || parseDeviceLabel(session.userAgent) || "";
    const category = classifyDeviceCategory(label || session.userAgent);
    if (category === "mobile") mobile += 1;
    else if (category === "desktop") desktop += 1;
    else unknown += 1;
  }

  return {
    mobile,
    desktop,
    unknown,
    total: mobile + desktop + unknown,
  };
}

export type PeriodTrafficSourceCount = {
  /** Raw trafficSource key stored on the session (e.g. google, direct). */
  source: string;
  count: number;
};

/** Unique sessions in period, grouped by first-touch trafficSource. */
export function countTrafficSourcesForPeriod(
  sessions: Array<
    Pick<
      VisitorSession,
      "trafficSource" | "firstReferrer" | "firstSeenAt" | "lastSeenAt"
    >
  >,
  period: Pick<StatsPeriodOption, "startDate" | "endDate">,
): PeriodTrafficSourceCount[] {
  const counts = new Map<string, number>();

  for (const session of sessions) {
    if (!sessionOverlapsPeriod(session, period)) continue;
    const raw = session.trafficSource?.trim();
    const source =
      raw || (session.firstReferrer?.trim() ? "otherReferral" : "direct");
    counts.set(source, (counts.get(source) ?? 0) + 1);
  }

  return [...counts.entries()]
    .map(([source, count]) => ({ source, count }))
    .sort(
      (a, b) => b.count - a.count || a.source.localeCompare(b.source, "en"),
    );
}
