import { localizedPath } from "@/i18n/localizedPath";
import { type AdminUiLang, DEFAULT_ADMIN_UI_LANG } from "./adminUiLocale";
import { formatAdminDate } from "./formatAdminDate";
import {
  isStorefrontAnalyticsLocale,
  parseBlogDimensionValue,
  parseLocalePrefixedDimension,
} from "./analyticsPathLabels";

export const ANALYTICS_DIMENSION_STYLES: Record<
  string,
  { bgcolor: string; color: string; border: string }
> = {
  OVERALL: { bgcolor: "#e3f2fd", color: "#1565c0", border: "#90caf9" },
  PRODUCT: { bgcolor: "#e0f2f1", color: "#00695c", border: "#80cbc4" },
  BLOG: { bgcolor: "#ede7f6", color: "#512da8", border: "#b39ddb" },
  BRAND: { bgcolor: "#e8f5e9", color: "#2e7d32", border: "#a5d6a7" },
  TAG: { bgcolor: "#e0f7fa", color: "#00838f", border: "#80deea" },
  CATEGORY: { bgcolor: "#f3e5f5", color: "#6a1b9a", border: "#ce93d8" },
  SEARCH: { bgcolor: "#e8eaf6", color: "#3949ab", border: "#9fa8da" },
  CAMPAIGN: { bgcolor: "#fff8e1", color: "#f57f17", border: "#ffe082" },
};

const DEFAULT_DIMENSION_STYLE = {
  bgcolor: "#f5f5f5",
  color: "#616161",
  border: "#e0e0e0",
};

export function getAnalyticsDimensionStyle(dimension?: string | null) {
  if (!dimension) return DEFAULT_DIMENSION_STYLE;
  return ANALYTICS_DIMENSION_STYLES[dimension] ?? DEFAULT_DIMENSION_STYLE;
}

const ANALYTICS_DIMENSION_ORDER: Record<string, number> = {
  OVERALL: 0,
  PRODUCT: 1,
  CATEGORY: 2,
  BRAND: 3,
  TAG: 4,
  SEARCH: 5,
  BLOG: 6,
  CAMPAIGN: 7,
};

export function comparePromotionDailyStats(
  a: {
    date?: string | null;
    dimension?: string | null;
    dimensionValue?: string | null;
  },
  b: {
    date?: string | null;
    dimension?: string | null;
    dimensionValue?: string | null;
  },
): number {
  const dateCompare = String(b.date ?? "").localeCompare(String(a.date ?? ""));
  if (dateCompare !== 0) return dateCompare;

  const dimA = ANALYTICS_DIMENSION_ORDER[a.dimension ?? ""] ?? 99;
  const dimB = ANALYTICS_DIMENSION_ORDER[b.dimension ?? ""] ?? 99;
  if (dimA !== dimB) return dimA - dimB;

  return String(a.dimensionValue ?? "").localeCompare(
    String(b.dimensionValue ?? ""),
    "zh-CN",
  );
}

export type AnalyticsTranslate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

export type AnalyticsDurationHelpers = {
  formatDuration: (seconds: number) => string;
  currentPage: string;
  gapTooLong: string;
  stayPrefix: string;
  gapActionSuffix: string;
  gapSuffix: string;
  buildStayLabel: (seconds: number) => string;
  buildGapAfterLabel: (seconds: number) => string;
  buildGapAfterActionLabel: (seconds: number) => string;
};

export function formatAdminDuration(
  totalSeconds: number,
  t: AnalyticsTranslate,
): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < 1) return t("analytics.duration.lessThanOneSecond");
  if (seconds < 60) {
    return t("analytics.duration.seconds", { count: seconds });
  }

  const minutes = Math.floor(seconds / 60);
  const remainSeconds = seconds % 60;
  if (minutes < 60) {
    return remainSeconds > 0
      ? t("analytics.duration.minutesSeconds", {
          minutes,
          seconds: remainSeconds,
        })
      : t("analytics.duration.minutes", { count: minutes });
  }

  const hours = Math.floor(minutes / 60);
  const remainMinutes = minutes % 60;
  if (remainMinutes > 0) {
    return t("analytics.duration.hoursMinutes", {
      hours,
      minutes: remainMinutes,
    });
  }
  return t("analytics.duration.hours", { count: hours });
}

export function createAnalyticsDurationHelpers(
  t: AnalyticsTranslate,
): AnalyticsDurationHelpers {
  const formatDuration = (seconds: number) => formatAdminDuration(seconds, t);
  return {
    formatDuration,
    currentPage: t("analytics.duration.currentPage"),
    gapTooLong: t("analytics.duration.gapTooLong"),
    stayPrefix: t("analytics.duration.stayPrefix"),
    gapActionSuffix: t("analytics.duration.gapActionSuffix"),
    gapSuffix: t("analytics.duration.gapSuffix"),
    buildStayLabel: (seconds) =>
      t("analytics.duration.stay", { duration: formatDuration(seconds) }),
    buildGapAfterLabel: (seconds) =>
      t("analytics.duration.gapAfter", { duration: formatDuration(seconds) }),
    buildGapAfterActionLabel: (seconds) =>
      t("analytics.duration.gapAfterAction", {
        duration: formatDuration(seconds),
      }),
  };
}

export function getAnalyticsDimensionLabel(
  dimension: string,
  t: AnalyticsTranslate,
): string {
  const key = `analytics.dimensions.${dimension}` as const;
  try {
    const label = t(key);
    return label === key ? dimension : label;
  } catch {
    return dimension;
  }
}

export function getVisitorEventLabel(
  eventType: string,
  t: AnalyticsTranslate,
): string {
  const key = `analytics.eventTypes.${eventType}` as const;
  try {
    const label = t(key);
    return label === key ? eventType : label;
  } catch {
    return eventType;
  }
}

const KNOWN_TRAFFIC_SOURCE_KEYS = new Set([
  "direct",
  "internal",
  "google",
  "baidu",
  "bing",
  "yahoo",
  "duckduckgo",
  "facebook",
  "instagram",
  "twitter",
  "youtube",
  "reddit",
  "linkedin",
  "tiktok",
  "other",
  "otherReferral",
]);

function isMissingTrafficSourceLabel(label: string, key: string): boolean {
  return label === key || label === `admin.${key}` || label.endsWith(`.${key}`);
}

export function getTrafficSourceLabel(
  trafficSource: string,
  t: AnalyticsTranslate,
): string {
  // Hostnames / unknown buckets: show raw value (avoid broken i18n key UI).
  if (
    !KNOWN_TRAFFIC_SOURCE_KEYS.has(trafficSource) ||
    trafficSource.includes(".") ||
    trafficSource.includes(":")
  ) {
    return trafficSource;
  }

  const key = `analytics.trafficSources.${trafficSource}`;
  try {
    const label = t(key);
    return isMissingTrafficSourceLabel(label, key) ? trafficSource : label;
  } catch {
    return trafficSource;
  }
}

function withLocaleLabel(locale: string, label: string): string {
  return `${locale} · ${label}`;
}

function formatListAwareRest(
  rest: string,
  listKey: string,
  t: AnalyticsTranslate,
): string {
  if (rest === "__list__") return t(listKey);
  return rest;
}

export function formatBlogDimensionValue(
  value: string | null | undefined,
  t: AnalyticsTranslate,
): string {
  if (!value || value === "ALL") return value ?? "-";
  const parsed = parseBlogDimensionValue(value);
  if (!parsed) return value;
  if (parsed.kind === "list") {
    return withLocaleLabel(
      parsed.locale,
      t("analytics.dimensionValues.blogList"),
    );
  }
  return withLocaleLabel(parsed.locale, parsed.slug || value);
}

/**
 * Storefront public path. The default locale has no prefix.
 *
 * Use a raw `<a>` (or `next/link`). Do not pass it to next-intl `Link`:
 * the admin UI language is not a storefront URL locale.
 *
 * `fallbackLocale` must be a storefront URL locale, never the admin UI language.
 */
export function getAnalyticsDimensionPublicPath(
  fallbackLocale: string,
  dimension?: string | null,
  dimensionValue?: string | null,
): string | null {
  const value = dimensionValue?.trim();
  if (!dimension || !value) return null;

  if (dimension === "OVERALL") {
    if (value === "ALL") return localizedPath(fallbackLocale, "/");
    if (isStorefrontAnalyticsLocale(value)) return localizedPath(value, "/");
    return null;
  }

  const prefixed = parseLocalePrefixedDimension(value);
  if (!prefixed) return null;
  const { locale, rest } = prefixed;

  if (dimension === "PRODUCT") {
    if (rest === "__list__") return localizedPath(locale, "/products");
    return localizedPath(locale, `/product/${encodeURIComponent(rest)}`);
  }

  if (dimension === "BLOG") {
    const parsed = parseBlogDimensionValue(value);
    if (!parsed) return null;
    if (parsed.kind === "list") return localizedPath(parsed.locale, "/blog");
    if (parsed.kind === "post" && parsed.slug) {
      return localizedPath(
        parsed.locale,
        `/post/${encodeURIComponent(parsed.slug)}`,
      );
    }
    if (parsed.kind === "category" && parsed.slug) {
      return localizedPath(
        parsed.locale,
        `/blog/${encodeURIComponent(parsed.slug)}`,
      );
    }
    return null;
  }

  if (dimension === "BRAND") {
    if (rest === "__list__") return localizedPath(locale, "/brands");
    return localizedPath(locale, `/brands/${encodeURIComponent(rest)}`);
  }

  if (dimension === "TAG") {
    if (rest === "__list__") return localizedPath(locale, "/tags");
    return localizedPath(locale, `/tags/${encodeURIComponent(rest)}`);
  }

  if (dimension === "CATEGORY") {
    if (rest === "__list__") return localizedPath(locale, "/categories");
    return localizedPath(locale, `/category/${encodeURIComponent(rest)}`);
  }

  if (dimension === "SEARCH") {
    return localizedPath(locale, `/search/${encodeURIComponent(rest)}`);
  }

  return null;
}

export function formatAnalyticsDimensionValue(
  dimension: string | null | undefined,
  dimensionValue: string | null | undefined,
  t: AnalyticsTranslate,
): string {
  if (!dimensionValue) return "-";
  if (dimension === "OVERALL") {
    if (dimensionValue === "ALL") {
      return t("analytics.dimensionValues.siteWide");
    }
    if (isStorefrontAnalyticsLocale(dimensionValue)) {
      return dimensionValue;
    }
    return dimensionValue;
  }
  if (dimension === "BLOG") {
    return formatBlogDimensionValue(dimensionValue, t);
  }

  const prefixed = parseLocalePrefixedDimension(dimensionValue);
  if (!prefixed) return dimensionValue;

  if (dimension === "PRODUCT") {
    return withLocaleLabel(
      prefixed.locale,
      formatListAwareRest(
        prefixed.rest,
        "analytics.dimensionValues.productList",
        t,
      ),
    );
  }
  if (dimension === "BRAND") {
    return withLocaleLabel(
      prefixed.locale,
      formatListAwareRest(
        prefixed.rest,
        "analytics.dimensionValues.brandList",
        t,
      ),
    );
  }
  if (dimension === "TAG") {
    return withLocaleLabel(
      prefixed.locale,
      formatListAwareRest(
        prefixed.rest,
        "analytics.dimensionValues.tagList",
        t,
      ),
    );
  }
  if (dimension === "CATEGORY") {
    return withLocaleLabel(
      prefixed.locale,
      formatListAwareRest(
        prefixed.rest,
        "analytics.dimensionValues.categoryList",
        t,
      ),
    );
  }

  return withLocaleLabel(prefixed.locale, prefixed.rest);
}

/** Whether a rolled/daily stat row belongs to the selected storefront locale filter. */
export function matchesAnalyticsLocaleFilter(
  dimension: string | null | undefined,
  dimensionValue: string | null | undefined,
  localeFilter: string,
): boolean {
  if (!localeFilter || localeFilter === "ALL") return true;
  const value = dimensionValue?.trim();
  if (!value) return false;

  if (dimension === "OVERALL") {
    return value === localeFilter;
  }

  const prefixed = parseLocalePrefixedDimension(value);
  return prefixed?.locale === localeFilter;
}

export function formatTrafficSourceLabel(
  trafficSource: string | null | undefined,
  firstReferrer: string | null | undefined,
  t: AnalyticsTranslate,
): string {
  if (!trafficSource) {
    return firstReferrer ? t("analytics.trafficSources.otherReferral") : "-";
  }
  return getTrafficSourceLabel(trafficSource, t);
}

export function formatUtmSummary(
  utmSource?: string | null,
  utmMedium?: string | null,
  utmCampaign?: string | null,
): string {
  const parts = [utmSource, utmMedium, utmCampaign].filter(Boolean);
  return parts.length > 0 ? parts.join(" / ") : "-";
}

export function formatAnalyticsDateTime(
  value: string | null | undefined,
  lang: AdminUiLang = DEFAULT_ADMIN_UI_LANG,
): string {
  return formatAdminDate(value, lang);
}

export function formatAnalyticsTimeShort(
  value: string | null | undefined,
  lang: AdminUiLang = DEFAULT_ADMIN_UI_LANG,
): string {
  return formatAdminDate(value, lang, {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
}

/**
 * Max countable gap between events / page dwell.
 * Longer idle breaks (tab left open, next-day return) are not counted.
 */
export const VISITOR_DURATION_MAX_GAP_SECONDS = 15 * 60;

/** Return seconds if within the countable window; otherwise null (do not count). */
export function toCountableDurationSeconds(seconds: number): number | null {
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  if (seconds > VISITOR_DURATION_MAX_GAP_SECONDS) return null;
  return seconds;
}

export type VisitorEventDuration = {
  label: string;
  seconds: number | null;
};

type VisitorEventLike = {
  id: string;
  visitorId: string;
  eventType: string;
  occurredAt: string;
};

const PAGE_EVENT_TYPES = new Set(["PAGE_VIEW", "PRODUCT_VIEW"]);

/** Compute per-event dwell/gap durations along a visitor timeline. */
export function buildEventDurationMap<T extends VisitorEventLike>(
  events: T[],
  helpers: AnalyticsDurationHelpers,
): Map<string, VisitorEventDuration> {
  const map = new Map<string, VisitorEventDuration>();
  const byVisitor = new Map<string, T[]>();

  for (const event of events) {
    if (!event.id || !event.visitorId || !event.occurredAt) continue;
    const group = byVisitor.get(event.visitorId) ?? [];
    group.push(event);
    byVisitor.set(event.visitorId, group);
  }

  for (const group of byVisitor.values()) {
    const sorted = [...group].sort(
      (a, b) =>
        new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime(),
    );

    for (let index = 0; index < sorted.length; index += 1) {
      const event = sorted[index];
      const previous = sorted[index - 1];
      const next = sorted[index + 1];
      const currentTime = new Date(event.occurredAt).getTime();
      const isPageEvent = PAGE_EVENT_TYPES.has(event.eventType);

      if (isPageEvent) {
        if (!next) {
          map.set(event.id, { label: helpers.currentPage, seconds: null });
          continue;
        }

        const rawStaySeconds = Math.max(
          0,
          (new Date(next.occurredAt).getTime() - currentTime) / 1000,
        );
        const staySeconds = toCountableDurationSeconds(rawStaySeconds);
        map.set(event.id, {
          label:
            staySeconds == null
              ? helpers.gapTooLong
              : helpers.buildStayLabel(staySeconds),
          seconds: staySeconds,
        });
        continue;
      }

      if (!previous) {
        map.set(event.id, { label: "-", seconds: null });
        continue;
      }

      const rawGapSeconds = Math.max(
        0,
        (currentTime - new Date(previous.occurredAt).getTime()) / 1000,
      );
      const gapSeconds = toCountableDurationSeconds(rawGapSeconds);
      map.set(event.id, {
        label:
          gapSeconds == null
            ? helpers.gapTooLong
            : helpers.buildGapAfterLabel(gapSeconds),
        seconds: gapSeconds,
      });
    }
  }

  return map;
}

export function truncateVisitorId(
  visitorId?: string | null,
  length = 8,
): string {
  if (!visitorId) return "-";
  if (visitorId.length <= length) return visitorId;
  return `${visitorId.slice(0, length)}…`;
}

export function formatIpLocation(
  ip?: string | null,
  country?: string | null,
  city?: string | null,
): { ip: string; location: string | null } {
  const ipLabel = ip?.trim() || "-";
  const location = [country, city].filter(Boolean).join(" · ") || null;
  return { ip: ipLabel, location };
}

/** Compact list view: location only, no IP. */
export function formatSessionLocationOnly(
  country?: string | null,
  city?: string | null,
): string {
  const location = [country, city].filter(Boolean).join(" · ");
  return location || "-";
}

export function formatGuestVisitorLabel(
  visitorId: string | null | undefined,
  t: AnalyticsTranslate,
): string {
  if (!visitorId) return t("analytics.visitor.guest");
  const short = visitorId.replace(/-/g, "").slice(0, 6).toLowerCase();
  return t("analytics.visitor.guestWithId", { id: short });
}

export function formatVisitorDisplay(
  session: {
    visitorId: string;
    linkedOwner?: string | null;
    linkedEmail?: string | null;
  },
  ownerEmailMap: Map<string, string>,
  t: AnalyticsTranslate,
): string {
  if (session.linkedOwner) {
    const email =
      session.linkedEmail?.trim() ||
      ownerEmailMap.get(session.linkedOwner)?.trim() ||
      "";
    if (email && email !== session.linkedOwner) return email;
    return t("analytics.visitor.loggedIn");
  }
  return formatGuestVisitorLabel(session.visitorId, t);
}

export function getVisitorSessionMinDurationOptions(t: AnalyticsTranslate) {
  return [
    { value: 0, label: t("common.all") },
    { value: 1, label: t("analytics.filters.durationGtOneSecond") },
    { value: 60, label: t("analytics.filters.durationGteOneMinute") },
    { value: 300, label: t("analytics.filters.durationGteFiveMinutes") },
    { value: 900, label: t("analytics.filters.durationGteFifteenMinutes") },
    { value: 1800, label: t("analytics.filters.durationGteThirtyMinutes") },
    { value: 3600, label: t("analytics.filters.durationGteOneHour") },
  ] as const;
}

export function getVisitorSessionMinVisitOptions(t: AnalyticsTranslate) {
  return [
    { value: 0, label: t("common.all") },
    { value: 2, label: t("analytics.filters.visitsGte2") },
    { value: 3, label: t("analytics.filters.visitsGte3") },
    { value: 5, label: t("analytics.filters.visitsGte5") },
    { value: 10, label: t("analytics.filters.visitsGte10") },
  ] as const;
}

export function formatVisitCountLabel(
  count: number,
  t: AnalyticsTranslate,
): string {
  return t("analytics.visitCount", { count });
}

export function formatCountTimes(count: number, t: AnalyticsTranslate): string {
  return t("analytics.countTimes", { count });
}
