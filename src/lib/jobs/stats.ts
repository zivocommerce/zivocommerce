import type { JobClient } from "./client";
import type { VisitorEvent } from "../admin/fetchAnalytics";
import {
  buildVisitorDailyStatWrites,
  serializeStats,
} from "../admin/aggregateVisitorStats";
import {
  getYesterdayDateStringInTimeZone,
  getZonedDayRange,
  isValidIanaTimeZone,
  DEFAULT_SITE_TIMEZONE,
} from "../kit/siteTimezone";

export async function storeZone(client: JobClient) {
  const { data, error } = await client.rpc("read_storefront_config", {
    requested_keys: ["site.timezone"],
  });
  if (error || !data) throw new Error("Store timezone unavailable");
  const zone =
    (data as Record<string, string>)["site.timezone"]?.trim() ||
    DEFAULT_SITE_TIMEZONE;
  if (!isValidIanaTimeZone(zone)) throw new Error("Invalid store timezone");
  return zone;
}

export async function runStats(
  client: JobClient,
  zone: string,
  now = new Date(),
  date = getYesterdayDateStringInTimeZone(now, zone),
) {
  if (
    !/^\d{4}-\d\d-\d\d$/.test(date) ||
    new Date(date).toISOString().slice(0, 10) !== date ||
    date > getYesterdayDateStringInTimeZone(now, zone)
  )
    throw new Error("Expected a completed store date");
  const { startIso, endIso } = getZonedDayRange(date, zone);
  const range = { day_start: startIso, day_end: endIso };
  const events: VisitorEvent[] = [];
  let cursor: VisitorEvent | undefined;
  for (;;) {
    const page = await client.rpc("job_visitor_page", {
      ...range,
      after_time: cursor?.occurredAt ?? null,
      after_id: cursor?.id ?? null,
    });
    if (page.error || !Array.isArray(page.data))
      throw new Error("Visitor page unavailable");
    const rows = page.data as VisitorEvent[];
    if (!rows.length) break;
    const last = rows[rows.length - 1];
    if (!last.id || !last.occurredAt || last.id === cursor?.id)
      throw new Error("Invalid event cursor");
    cursor = last;
    // Preserve PostgreSQL microseconds for keyset pagination, normalize for JS comparisons.
    for (const row of rows)
      events.push({
        ...row,
        occurredAt: new Date(row.occurredAt).toISOString(),
      });
    if (rows.length < 500) break;
  }
  if (!events.length) return { date, eventCount: 0, statCount: 0 };
  const { writes, eventCount } = buildVisitorDailyStatWrites(
    events,
    date,
    zone,
  );
  if (eventCount !== events.length) throw new Error("Incomplete visitor day");
  const { error } = await client.rpc("job_publish_stats", {
    ...range,
    target_date: date,
    event_count: eventCount,
    stats: serializeStats(writes),
  });
  if (error) throw new Error("Unable to publish visitor statistics");
  return { date, eventCount, statCount: writes.length };
}
