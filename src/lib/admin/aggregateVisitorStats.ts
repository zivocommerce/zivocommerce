import type { VisitorEvent } from "@/lib/admin/fetchAnalytics";
import {
  getBlogDimensionRaw,
  getBrandDimensionValue,
  getCategoryDimensionValue,
  getProductDimensionValue,
  getProductSlugFromPath,
  getSearchDimensionValue,
  getTagDimensionValue,
  isBlogViewPath,
  resolveStorefrontAnalyticsLocale,
  withAnalyticsLocale,
} from "@/lib/admin/analyticsPathLabels";
import {
  DEFAULT_SITE_TIMEZONE,
  getDateStringInTimeZone,
  getZonedDayRange,
} from "@/lib/site/siteTimezone";

type CounterKey =
  | "pageViews"
  | "productViews"
  | "searches"
  | "addToCarts"
  | "checkoutStarts"
  | "externalClicks";

const EVENT_COUNTER_MAP: Record<string, CounterKey | null> = {
  PAGE_VIEW: "pageViews",
  // Counted via PAGE_VIEW path (like blogViews) to avoid double-counting with trackPageView.
  PRODUCT_VIEW: null,
  SEARCH: "searches",
  ADD_TO_CART: "addToCarts",
  REMOVE_FROM_CART: null,
  CHECKOUT_START: "checkoutStarts",
  BANNER_CLICK: null,
  EXTERNAL_CLICK: "externalClicks",
};

type AggregateBucket = {
  pageViews: number;
  productViews: number;
  blogViews: number;
  searches: number;
  addToCarts: number;
  checkoutStarts: number;
  externalClicks: number;
  visitors: Set<string>;
};

function emptyBucket(): AggregateBucket {
  return {
    pageViews: 0,
    productViews: 0,
    blogViews: 0,
    searches: 0,
    addToCarts: 0,
    checkoutStarts: 0,
    externalClicks: 0,
    visitors: new Set<string>(),
  };
}

function applyEventToBucket(bucket: AggregateBucket, event: VisitorEvent) {
  const counterKey = EVENT_COUNTER_MAP[event.eventType ?? ""] ?? null;
  const visitorId = event.visitorId ?? "";

  if (visitorId) {
    bucket.visitors.add(visitorId);
  }
  if (counterKey) {
    bucket[counterKey] += 1;
  }
  if (event.eventType === "PAGE_VIEW" && isBlogViewPath(event.path)) {
    bucket.blogViews += 1;
  }
  if (event.eventType === "PAGE_VIEW" && getProductSlugFromPath(event.path)) {
    bucket.productViews += 1;
  }
}

function touchBucket(
  buckets: Map<string, AggregateBucket>,
  key: string,
  event: VisitorEvent,
) {
  const bucket = buckets.get(key) ?? emptyBucket();
  applyEventToBucket(bucket, event);
  buckets.set(key, bucket);
}

export function getUtcDateString(date = new Date()): string {
  return getDateStringInTimeZone(date);
}

export function getUtcDateRange(date: string, timeZone?: string) {
  return getZonedDayRange(date, timeZone);
}

function eventInRange(occurredAt: string, startIso: string, endIso: string) {
  return occurredAt >= startIso && occurredAt < endIso;
}

function getEventCampaign(event: VisitorEvent): string | undefined {
  const metadata =
    event.metadata && typeof event.metadata === "object"
      ? (event.metadata as Record<string, unknown>)
      : undefined;
  const campaign = metadata?.utmCampaign;
  return typeof campaign === "string" && campaign.trim()
    ? campaign.trim()
    : undefined;
}

function resolveSearchDimensionValue(event: VisitorEvent): string | undefined {
  const fromEvent = event.searchQuery?.trim();
  if (fromEvent) return fromEvent.slice(0, 100);
  if (event.eventType === "PAGE_VIEW") {
    return getSearchDimensionValue(event.path);
  }
  return undefined;
}

/** Aggregate visitor statistics for the admin dashboard. */
export function buildVisitorDailyStatWrites(
  events: VisitorEvent[],
  date: string,
  timeZone: string = DEFAULT_SITE_TIMEZONE,
) {
  const { startIso, endIso } = getUtcDateRange(date, timeZone);
  const dayEvents = events.filter(
    (event) =>
      event.occurredAt && eventInRange(event.occurredAt, startIso, endIso),
  );

  const overall = emptyBucket();
  const overallByLocale = new Map<string, AggregateBucket>();
  const productBuckets = new Map<string, AggregateBucket>();
  const blogBuckets = new Map<string, AggregateBucket>();
  const brandBuckets = new Map<string, AggregateBucket>();
  const tagBuckets = new Map<string, AggregateBucket>();
  const categoryBuckets = new Map<string, AggregateBucket>();
  const searchBuckets = new Map<string, AggregateBucket>();
  const campaignBuckets = new Map<string, AggregateBucket>();

  for (const event of dayEvents) {
    applyEventToBucket(overall, event);

    const locale = resolveStorefrontAnalyticsLocale(event.path, event.locale);
    if (!locale) continue;

    touchBucket(overallByLocale, locale, event);

    const localize = (raw: string | undefined) =>
      raw ? withAnalyticsLocale(locale, raw) : undefined;

    const productDim = localize(
      event.productSlug?.trim() || getProductDimensionValue(event.path),
    );
    if (productDim) {
      touchBucket(productBuckets, productDim, event);
    }

    const searchDim = localize(resolveSearchDimensionValue(event));
    if (searchDim) {
      touchBucket(searchBuckets, searchDim, event);
    }

    if (event.eventType === "PAGE_VIEW") {
      const blogSlug = localize(getBlogDimensionRaw(event.path));
      if (blogSlug) touchBucket(blogBuckets, blogSlug, event);

      const brandSlug = localize(getBrandDimensionValue(event.path));
      if (brandSlug) touchBucket(brandBuckets, brandSlug, event);

      const tagSlug = localize(getTagDimensionValue(event.path));
      if (tagSlug) touchBucket(tagBuckets, tagSlug, event);

      const categorySlug = localize(getCategoryDimensionValue(event.path));
      if (categorySlug) touchBucket(categoryBuckets, categorySlug, event);
    }

    const campaign = localize(getEventCampaign(event));
    if (campaign) {
      touchBucket(campaignBuckets, campaign, event);
    }
  }

  const writes: Array<{
    statKey: string;
    dimension: string;
    dimensionValue: string;
    bucket: AggregateBucket;
  }> = [
    {
      statKey: `${date}#OVERALL#ALL`,
      dimension: "OVERALL",
      dimensionValue: "ALL",
      bucket: overall,
    },
  ];

  const appendDimension = (
    dimension: string,
    buckets: Map<string, AggregateBucket>,
  ) => {
    for (const [dimensionValue, bucket] of buckets) {
      writes.push({
        statKey: `${date}#${dimension}#${dimensionValue}`,
        dimension,
        dimensionValue,
        bucket,
      });
    }
  };

  appendDimension("OVERALL", overallByLocale);
  appendDimension("PRODUCT", productBuckets);
  appendDimension("BLOG", blogBuckets);
  appendDimension("BRAND", brandBuckets);
  appendDimension("TAG", tagBuckets);
  appendDimension("CATEGORY", categoryBuckets);
  appendDimension("SEARCH", searchBuckets);
  appendDimension("CAMPAIGN", campaignBuckets);

  return {
    date,
    eventCount: dayEvents.length,
    writes,
  };
}

export function serializeStats(
  writes: ReturnType<typeof buildVisitorDailyStatWrites>["writes"],
) {
  return writes.map((write) => ({
    statKey: write.statKey,
    dimension: write.dimension,
    dimensionValue: write.dimensionValue,
    pageViews: write.bucket.pageViews,
    productViews: write.bucket.productViews,
    blogViews: write.bucket.blogViews,
    searches: write.bucket.searches,
    addToCarts: write.bucket.addToCarts,
    checkoutStarts: write.bucket.checkoutStarts,
    externalClicks: write.bucket.externalClicks,
  }));
}

/** Distinct store-calendar dates that have at least one visitor event. */
export function collectEventDatesInTimeZone(
  events: VisitorEvent[],
  timeZone: string = DEFAULT_SITE_TIMEZONE,
): string[] {
  const dates = new Set<string>();
  for (const event of events) {
    if (!event.occurredAt) continue;
    const at = new Date(event.occurredAt);
    if (Number.isNaN(at.getTime())) continue;
    dates.add(getDateStringInTimeZone(at, timeZone));
  }
  return [...dates].sort();
}
