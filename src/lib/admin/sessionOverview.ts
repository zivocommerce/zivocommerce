import {
  type AnalyticsDurationHelpers,
  type AnalyticsTranslate,
  formatGuestVisitorLabel,
  formatIpLocation,
  formatTrafficSourceLabel,
  formatUtmSummary,
  formatVisitorDisplay,
  toCountableDurationSeconds,
  VISITOR_DURATION_MAX_GAP_SECONDS,
} from "@/lib/admin/analyticsLabels";
import type { VisitorSession } from "@/lib/admin/fetchAnalytics";
import { parseVisitorSessionNote } from "@/lib/admin/visitorSessionNote";

type EventLike = {
  id: string;
  visitorId: string;
  eventType: string;
  occurredAt: string;
};

export type SessionOverviewStats = {
  totalDurationLabel: string;
  totalDurationSeconds: number;
  visitSegmentCount: number;
  pageViewCount: number;
  actionCount: number;
  firstSeenAt: string | null;
  lastSeenAt: string | null;
};

function sessionWallClockSeconds(
  session?: Pick<VisitorSession, "firstSeenAt" | "lastSeenAt"> | null,
): number {
  if (!session?.firstSeenAt || !session?.lastSeenAt) return 0;
  return Math.max(
    0,
    (new Date(session.lastSeenAt).getTime() -
      new Date(session.firstSeenAt).getTime()) /
      1000,
  );
}

/** Wall-clock span from firstSeenAt to lastSeenAt (includes idle). */
export function computeSessionWallClockSeconds(
  session?: Pick<VisitorSession, "firstSeenAt" | "lastSeenAt"> | null,
): number {
  return sessionWallClockSeconds(session);
}

function eventTimesMs(events: EventLike[]): number[] {
  return events
    .map((event) => new Date(event.occurredAt).getTime())
    .filter((time) => !Number.isNaN(time))
    .sort((a, b) => a - b);
}

function sumCountableEventGaps(events: EventLike[]): number {
  const times = eventTimesMs(events);
  if (times.length < 2) return 0;

  let total = 0;
  for (let i = 1; i < times.length; i += 1) {
    const gapSeconds = (times[i] - times[i - 1]) / 1000;
    const countable = toCountableDurationSeconds(gapSeconds);
    if (countable != null) total += countable;
  }
  return total;
}

/** Count gaps longer than 15 minutes (idle breaks between events). */
export function countOverlongEventGaps(events: EventLike[]): number {
  const times = eventTimesMs(events);
  if (times.length < 2) return 0;

  let count = 0;
  for (let i = 1; i < times.length; i += 1) {
    const gapSeconds = (times[i] - times[i - 1]) / 1000;
    if (gapSeconds > VISITOR_DURATION_MAX_GAP_SECONDS) count += 1;
  }
  return count;
}

/**
 * Visit segments = overlong gaps + 1.
 * Example: 2 idle breaks longer than 15 minutes → 3 visits.
 */
export function computeVisitSegmentCount(events: EventLike[]): number {
  if (events.length === 0) return 1;
  return countOverlongEventGaps(events) + 1;
}

export function buildVisitSegmentCountByVisitor(
  events: EventLike[],
): Map<string, number> {
  const byVisitor = new Map<string, EventLike[]>();
  for (const event of events) {
    if (!event.visitorId) continue;
    const group = byVisitor.get(event.visitorId) ?? [];
    group.push(event);
    byVisitor.set(event.visitorId, group);
  }

  const result = new Map<string, number>();
  for (const [visitorId, group] of byVisitor) {
    result.set(visitorId, computeVisitSegmentCount(group));
  }
  return result;
}

/** Total visit duration per visitor (sums only valid gaps ≤ 15 minutes). */
export function buildActiveDurationSecondsByVisitor(
  sessions: Array<
    Pick<VisitorSession, "visitorId" | "firstSeenAt" | "lastSeenAt">
  >,
  events: EventLike[],
): Map<string, number> {
  const byVisitor = new Map<string, EventLike[]>();
  for (const event of events) {
    if (!event.visitorId) continue;
    const group = byVisitor.get(event.visitorId) ?? [];
    group.push(event);
    byVisitor.set(event.visitorId, group);
  }

  const result = new Map<string, number>();
  for (const session of sessions) {
    result.set(
      session.visitorId,
      computeSessionDurationSeconds(
        session,
        byVisitor.get(session.visitorId) ?? [],
      ),
    );
  }
  return result;
}

export function formatActiveDurationLabel(
  seconds: number,
  helpers: AnalyticsDurationHelpers,
  session?: Pick<VisitorSession, "firstSeenAt" | "lastSeenAt"> | null,
): string {
  if (seconds > 0) return helpers.formatDuration(seconds);
  if (sessionWallClockSeconds(session) > VISITOR_DURATION_MAX_GAP_SECONDS) {
    return helpers.gapTooLong;
  }
  return helpers.formatDuration(0);
}

/**
 * Active duration: sum consecutive event gaps ≤ 15 minutes,
 * plus trailing engagement from last event → session.lastSeenAt (heartbeats).
 * Gaps longer than 15 minutes are idle breaks and contribute 0.
 * Session first/last alone (no events) treats the whole span the same way.
 */
export function computeSessionDurationSeconds(
  session?: Pick<VisitorSession, "firstSeenAt" | "lastSeenAt"> | null,
  events?: EventLike[],
): number {
  const wallClock =
    toCountableDurationSeconds(sessionWallClockSeconds(session)) ?? 0;

  if (events && events.length > 0) {
    let total = sumCountableEventGaps(events);

    if (session?.lastSeenAt) {
      const times = eventTimesMs(events);
      const lastEventMs = times[times.length - 1];
      if (lastEventMs != null) {
        const trailingSeconds =
          (new Date(session.lastSeenAt).getTime() - lastEventMs) / 1000;
        const countable = toCountableDurationSeconds(trailingSeconds);
        if (countable != null) total += countable;
      }
    }

    // Prefer the larger of event-based and session wall-clock (heartbeats bump
    // lastSeenAt even when event timestamps / clock skew under-count).
    return Math.max(total, wallClock);
  }

  return wallClock;
}

export function computeSessionOverviewStats(
  session: VisitorSession | null | undefined,
  events: EventLike[],
  helpers: AnalyticsDurationHelpers,
): SessionOverviewStats {
  const visitorEvents = session
    ? events.filter((event) => event.visitorId === session.visitorId)
    : events;

  const pageViewCount = visitorEvents.filter(
    (event) => event.eventType === "PAGE_VIEW",
  ).length;
  const actionCount = visitorEvents.filter(
    (event) => event.eventType !== "PAGE_VIEW",
  ).length;

  const totalDurationSeconds = computeSessionDurationSeconds(
    session,
    visitorEvents,
  );

  return {
    totalDurationLabel: formatActiveDurationLabel(
      totalDurationSeconds,
      helpers,
      session,
    ),
    totalDurationSeconds,
    visitSegmentCount: computeVisitSegmentCount(visitorEvents),
    pageViewCount,
    actionCount,
    firstSeenAt: session?.firstSeenAt ?? visitorEvents[0]?.occurredAt ?? null,
    lastSeenAt:
      session?.lastSeenAt ??
      visitorEvents[visitorEvents.length - 1]?.occurredAt ??
      null,
  };
}

export function formatSessionIpSummary(
  session?: Pick<
    VisitorSession,
    "ip" | "firstIp" | "ipCountry" | "ipCity"
  > | null,
): string {
  const ipInfo = formatIpLocation(
    session?.ip || session?.firstIp,
    session?.ipCountry,
    session?.ipCity,
  );
  if (ipInfo.location) {
    return `${ipInfo.ip} · ${ipInfo.location}`;
  }
  return ipInfo.ip;
}

export function formatSessionSourceSummary(
  session:
    | Pick<
        VisitorSession,
        | "trafficSource"
        | "firstReferrer"
        | "utmSource"
        | "utmMedium"
        | "utmCampaign"
      >
    | null
    | undefined,
  t: AnalyticsTranslate,
): { traffic: string; utm: string } {
  return {
    traffic: formatTrafficSourceLabel(
      session?.trafficSource,
      session?.firstReferrer,
      t,
    ),
    utm: formatUtmSummary(
      session?.utmSource,
      session?.utmMedium,
      session?.utmCampaign,
    ),
  };
}

export type VisitorSessionFilterState = {
  query: string;
  visitorType: "ALL" | "LOGGED_IN" | "GUEST";
  country: string;
  locale: string;
  trafficSource: string;
  noteFilter: "ALL" | "WITH_NOTE" | "WITHOUT_NOTE";
  /** 0 = no minimum visit segments; otherwise require visitCount ≥ value */
  minVisitCount: number;
  /**
   * 0 = no minimum.
   * 1 = exclusive `> 1` second; other values use `≥ min` (total active duration).
   */
  minDurationSeconds: number;
};

export const DEFAULT_VISITOR_SESSION_FILTERS: VisitorSessionFilterState = {
  query: "",
  visitorType: "ALL",
  country: "ALL",
  locale: "ALL",
  trafficSource: "ALL",
  noteFilter: "ALL",
  minVisitCount: 0,
  minDurationSeconds: 0,
};

function sessionSearchText(
  session: VisitorSession,
  ownerEmailMap: Map<string, string>,
  t: AnalyticsTranslate,
): string {
  const parts = [
    session.visitorId,
    session.linkedOwner,
    ownerEmailMap.get(session.linkedOwner ?? ""),
    formatVisitorDisplay(session, ownerEmailMap, t),
    formatGuestVisitorLabel(session.visitorId, t),
    parseVisitorSessionNote(session.adminNote).text,
    session.referralCode,
    session.ipCountry,
    session.ipCity,
    session.ip,
    session.firstIp,
    session.device,
    session.userAgent,
    session.utmSource,
    session.utmMedium,
    session.utmCampaign,
    session.firstReferrer,
    session.trafficSource,
    formatTrafficSourceLabel(session.trafficSource, session.firstReferrer, t),
  ];

  return parts
    .filter((value): value is string => Boolean(value?.trim()))
    .join(" ")
    .toLowerCase();
}

export function filterVisitorSessions(
  sessions: VisitorSession[],
  filters: VisitorSessionFilterState,
  ownerEmailMap: Map<string, string>,
  t: AnalyticsTranslate,
  activeDurationByVisitor?: Map<string, number>,
  visitCountByVisitor?: Map<string, number>,
): VisitorSession[] {
  const query = filters.query.trim().toLowerCase();

  return sessions.filter((session) => {
    if (filters.visitorType === "LOGGED_IN" && !session.linkedOwner) {
      return false;
    }
    if (filters.visitorType === "GUEST" && session.linkedOwner) {
      return false;
    }
    if (
      filters.country !== "ALL" &&
      (session.ipCountry?.trim().toUpperCase() ?? "") !== filters.country
    ) {
      return false;
    }
    if (filters.locale !== "ALL" && (session.locale ?? "") !== filters.locale) {
      return false;
    }
    if (
      filters.trafficSource !== "ALL" &&
      (session.trafficSource ?? "") !== filters.trafficSource
    ) {
      return false;
    }
    if (filters.noteFilter === "WITH_NOTE" && !session.adminNote?.trim()) {
      return false;
    }
    if (filters.noteFilter === "WITHOUT_NOTE" && session.adminNote?.trim()) {
      return false;
    }
    if (filters.minVisitCount > 0) {
      const visitCount = visitCountByVisitor?.get(session.visitorId) ?? 1;
      if (visitCount < filters.minVisitCount) return false;
    }
    if (filters.minDurationSeconds > 0) {
      const durationSeconds =
        activeDurationByVisitor?.get(session.visitorId) ??
        computeSessionDurationSeconds(session);
      if (filters.minDurationSeconds === 1) {
        if (!(durationSeconds > 1)) return false;
      } else if (durationSeconds < filters.minDurationSeconds) {
        return false;
      }
    }
    if (
      query &&
      !sessionSearchText(session, ownerEmailMap, t).includes(query)
    ) {
      return false;
    }
    return true;
  });
}

export function collectVisitorSessionFilterOptions(sessions: VisitorSession[]) {
  const countries = new Set<string>();
  const locales = new Set<string>();
  const trafficSources = new Set<string>();

  for (const session of sessions) {
    const country = session.ipCountry?.trim().toUpperCase();
    if (country) countries.add(country);
    if (session.locale?.trim()) locales.add(session.locale.trim());
    if (session.trafficSource?.trim()) {
      trafficSources.add(session.trafficSource.trim());
    }
  }

  return {
    countries: [...countries].sort((a, b) => a.localeCompare(b)),
    locales: [...locales].sort((a, b) => a.localeCompare(b, "zh-CN")),
    trafficSources: [...trafficSources].sort((a, b) => a.localeCompare(b)),
  };
}

export function hasActiveVisitorSessionFilters(
  filters: VisitorSessionFilterState,
): boolean {
  return (
    filters.query.trim() !== "" ||
    filters.visitorType !== "ALL" ||
    filters.country !== "ALL" ||
    filters.locale !== "ALL" ||
    filters.trafficSource !== "ALL" ||
    filters.noteFilter !== "ALL" ||
    filters.minVisitCount > 0 ||
    filters.minDurationSeconds > 0
  );
}
