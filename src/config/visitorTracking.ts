export const VISITOR_ID_COOKIE = "zivo-anon-mark";
export const VISITOR_ID_MAX_AGE_DAYS = 365;

export const VISITOR_UTM_COOKIES = {
  source: "zivo-campaign-src",
  medium: "zivo-campaign-med",
  campaign: "zivo-drive-nam",
} as const;

export const VISITOR_FLUSH_DEBOUNCE_MS = 1500;
export const VISITOR_MAX_QUEUE_SIZE = 10;
export const VISITOR_REFERRER_CAPTURED_KEY = "zivo-refsrc-noted";
/** Early engagement pings (first N at this interval), then switch to steady interval. */
export const VISITOR_HEARTBEAT_FIRST_MS = 5_000;
/** How many early pings use VISITOR_HEARTBEAT_FIRST_MS before steady cadence. */
export const VISITOR_HEARTBEAT_EARLY_COUNT = 2;
/** Steady pings while the tab stays open after the early window. */
export const VISITOR_HEARTBEAT_INTERVAL_MS = 15_000;

export const VISITOR_EVENT_TYPES = [
  "PAGE_VIEW",
  "PRODUCT_VIEW",
  "SEARCH",
  "ADD_TO_CART",
  "REMOVE_FROM_CART",
  "CHECKOUT_START",
  "BANNER_CLICK",
  "EXTERNAL_CLICK",
  /** Client ping: updates session lastSeenAt; not stored as a timeline event */
  "SESSION_HEARTBEAT",
] as const;

export type VisitorEventType = (typeof VISITOR_EVENT_TYPES)[number];

export type VisitorTrackEvent = {
  eventType: VisitorEventType;
  occurredAt?: string;
  path?: string;
  locale?: string;
  productSlug?: string;
  searchQuery?: string;
  metadata?: Record<string, string>;
};
