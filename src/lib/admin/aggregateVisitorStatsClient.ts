import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import type { VisitorEvent } from "@/lib/admin/fetchAnalytics";
import {
  buildVisitorDailyStatWrites,
  collectEventDatesInTimeZone,
  serializeStats,
} from "@/lib/admin/aggregateVisitorStats";
import {
  DEFAULT_SITE_TIMEZONE,
  getDateStringInTimeZone,
} from "@/lib/site/siteTimezone";

export {
  buildVisitorDailyStatWrites,
  collectEventDatesInTimeZone,
  getUtcDateRange,
  getUtcDateString,
  serializeStats,
} from "@/lib/admin/aggregateVisitorStats";

async function replaceDailyStats(
  date: string,
  writes: ReturnType<typeof buildVisitorDailyStatWrites>["writes"],
) {
  const { error } = await getGen3BrowserClient().rpc(
    "replace_promotion_daily_stats",
    {
      stat_date: date,
      rows: serializeStats(writes),
    },
  );
  if (error) throw new Error(error.message, { cause: error });
}

export async function aggregateVisitorStatsForDate(
  events: VisitorEvent[],
  date?: string,
  timeZone: string = DEFAULT_SITE_TIMEZONE,
  options?: { skipDelete?: boolean },
): Promise<{
  date: string;
  deletedStats: number;
  statCount: number;
  eventCount: number;
}> {
  const resolvedDate = date ?? getDateStringInTimeZone(new Date(), timeZone);
  const { writes, eventCount } = buildVisitorDailyStatWrites(
    events,
    resolvedDate,
    timeZone,
  );

  if (!options?.skipDelete) {
    await replaceDailyStats(resolvedDate, writes);
  }
  const deletedStats = options?.skipDelete ? 0 : writes.length;

  return {
    date: resolvedDate,
    deletedStats,
    statCount: writes.length,
    eventCount,
  };
}

/**
 * Rebuild every store-calendar day that still has raw visitor events.
 * Does not wipe aggregate-only days (events may have already TTL'd).
 * Use after dimension-format changes or timezone cutovers.
 */
export async function aggregateVisitorStatsForAllDates(
  events: VisitorEvent[],
  timeZone: string = DEFAULT_SITE_TIMEZONE,
): Promise<{
  dates: string[];
  deletedStats: number;
  statCount: number;
  eventCount: number;
}> {
  const dates = collectEventDatesInTimeZone(events, timeZone);

  let deletedStats = 0;
  let statCount = 0;
  let eventCount = 0;

  for (const date of dates) {
    const result = await aggregateVisitorStatsForDate(events, date, timeZone);
    deletedStats += result.deletedStats;
    statCount += result.statCount;
    eventCount += result.eventCount;
  }

  return { dates, deletedStats, statCount, eventCount };
}
