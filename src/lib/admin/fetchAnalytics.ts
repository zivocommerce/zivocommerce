import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { comparePromotionDailyStats } from "@/lib/admin/analyticsLabels";

export type PromotionDailyStat = {
  statKey?: string | null;
  date?: string | null;
  dimension?: string | null;
  dimensionValue?: string | null;
  pageViews?: number | null;
  productViews?: number | null;
  blogViews?: number | null;
  searches?: number | null;
  addToCarts?: number | null;
  checkoutStarts?: number | null;
  externalClicks?: number | null;
  uniqueVisitors?: number | null;
};

export type VisitorSession = {
  visitorId: string;
  ip?: string | null;
  firstIp?: string | null;
  device?: string | null;
  locale?: string | null;
  linkedOwner?: string | null;
  linkedEmail?: string | null;
  ipCountry?: string | null;
  ipCity?: string | null;
  firstSeenAt?: string | null;
  lastSeenAt?: string | null;
  userAgent?: string | null;
  firstReferrer?: string | null;
  trafficSource?: string | null;
  utmSource?: string | null;
  utmMedium?: string | null;
  utmCampaign?: string | null;
  referralCode?: string | null;
  adminNote?: string | null;
};

export type VisitorEvent = {
  id: string;
  visitorId: string;
  eventType: string;
  occurredAt: string;
  path?: string | null;
  locale?: string | null;
  productSlug?: string | null;
  searchQuery?: string | null;
  metadata?: Record<string, string> | null;
};

async function readJson<T>(name: string, args?: Record<string, unknown>) {
  const { data, error } = await getGen3BrowserClient().rpc(name, args);
  if (error) throw new Error(error.message, { cause: error });
  return (Array.isArray(data) ? data : []) as T[];
}

export async function fetchPromotionDailyStats(): Promise<
  PromotionDailyStat[]
> {
  const rows = await readJson<PromotionDailyStat>("list_promotion_daily_stats");
  return rows.sort(comparePromotionDailyStats);
}

export function buildOwnerEmailMap(
  sessions: Array<Pick<VisitorSession, "linkedOwner" | "linkedEmail">>,
): Map<string, string> {
  const map = new Map<string, string>();
  for (const session of sessions) {
    const owner = session.linkedOwner?.trim();
    const email = session.linkedEmail?.trim();
    if (owner && email) map.set(owner, email);
  }
  return map;
}

export async function fetchVisitorSessions(): Promise<VisitorSession[]> {
  return readJson<VisitorSession>("list_visitor_sessions_admin");
}

export async function updateVisitorSessionNote(
  visitorId: string,
  adminNote: string,
): Promise<void> {
  const { error } = await getGen3BrowserClient().rpc(
    "update_visitor_session_note",
    { target_visitor: visitorId, note: adminNote.trim().slice(0, 500) },
  );
  if (error) throw new Error(error.message, { cause: error });
}

export async function fetchVisitorEvents(
  visitorId?: string,
): Promise<VisitorEvent[]> {
  return readJson<VisitorEvent>("list_visitor_events_admin", {
    target_visitor: visitorId ?? null,
  });
}

import type { SyncBlogViewCountsResult } from "@/lib/admin/syncBlogViewCounts";

export async function runBlogViewCountSync(): Promise<SyncBlogViewCountsResult> {
  const { syncBlogViewCountsFromStats } =
    await import("@/lib/admin/syncBlogViewCounts");
  return syncBlogViewCountsFromStats();
}

export async function runVisitorStatsAggregation(date?: string): Promise<{
  date: string;
  statCount: number;
  eventCount: number;
  blogViewSync: SyncBlogViewCountsResult;
}> {
  const { aggregateVisitorStatsForDate } =
    await import("@/lib/admin/aggregateVisitorStatsClient");
  const { syncBlogViewCountsFromStats } =
    await import("@/lib/admin/syncBlogViewCounts");
  const { fetchSiteSettings } = await import("@/lib/site/fetchSiteSettings");
  const siteSettings = await fetchSiteSettings();
  const events = await fetchVisitorEvents();
  const aggregation = await aggregateVisitorStatsForDate(
    events,
    date,
    siteSettings.timezone,
  );
  const blogViewSync = await syncBlogViewCountsFromStats();
  return { ...aggregation, blogViewSync };
}

export async function runVisitorStatsBackfill(): Promise<{
  dates: string[];
  deletedStats: number;
  statCount: number;
  eventCount: number;
  blogViewSync: SyncBlogViewCountsResult;
}> {
  const { aggregateVisitorStatsForAllDates } =
    await import("@/lib/admin/aggregateVisitorStatsClient");
  const { syncBlogViewCountsFromStats } =
    await import("@/lib/admin/syncBlogViewCounts");
  const { fetchSiteSettings } = await import("@/lib/site/fetchSiteSettings");
  const siteSettings = await fetchSiteSettings();
  const events = await fetchVisitorEvents();
  const aggregation = await aggregateVisitorStatsForAllDates(
    events,
    siteSettings.timezone,
  );
  const blogViewSync = await syncBlogViewCountsFromStats();
  return { ...aggregation, blogViewSync };
}

export function getOverallStatForDate(
  stats: PromotionDailyStat[],
  date: string,
): PromotionDailyStat | undefined {
  return stats.find(
    (item) =>
      item.date === date &&
      item.dimension === "OVERALL" &&
      item.dimensionValue === "ALL",
  );
}

export function getLatestOverallStat(
  stats: PromotionDailyStat[],
): PromotionDailyStat | undefined {
  const dates = [
    ...new Set(stats.map((item) => item.date).filter(Boolean) as string[]),
  ].sort((a, b) => b.localeCompare(a));
  for (const date of dates) {
    const overall = getOverallStatForDate(stats, date);
    if (overall) return overall;
  }
  return undefined;
}
