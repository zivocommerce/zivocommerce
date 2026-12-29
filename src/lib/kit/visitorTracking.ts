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

export type VisitorEventInput = {
  eventType: string;
  occurredAt?: string;
  path?: string;
  locale?: string;
  productSlug?: string;
  searchQuery?: string;
  metadata?: Record<string, unknown>;
};

export type RecordVisitorEventsPayload = {
  visitorId: string;
  ip?: string;
  userAgent?: string;
  locale?: string;
  referralCode?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  /** Sent on first report; empty string means direct visit */
  referrer?: string;
  /** Storefront host for classifying same-site referrers as internal */
  siteHost?: string;
  events: VisitorEventInput[];
};

export const MAX_EVENTS_PER_BATCH = 20;
export const MAX_EVENTS_PER_MINUTE_PER_VISITOR = 60;
export const MAX_EVENTS_PER_MINUTE_PER_IP = 120;
export const EVENT_TTL_DAYS = 90;
export const MAX_STRING_LENGTH = 500;
export const MAX_SEARCH_QUERY_LENGTH = 100;

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidVisitorId(
  visitorId: string | undefined | null,
): boolean {
  return !!visitorId && UUID_PATTERN.test(visitorId);
}

function sanitizeMetadata(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const safeKey = truncate(key, 40);
    if (!safeKey || typeof value !== "string") continue;
    const safeValue = truncate(value, MAX_STRING_LENGTH);
    if (safeValue) out[safeKey] = safeValue;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function truncate(value: string | undefined, max: number): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return trimmed.length > max ? trimmed.slice(0, max) : trimmed;
}

export function sanitizeVisitorEvent(
  raw: VisitorEventInput,
): VisitorEventInput | null {
  const eventType = raw.eventType?.trim().toUpperCase();
  if (
    !eventType ||
    !VISITOR_EVENT_TYPES.includes(eventType as VisitorEventType)
  ) {
    return null;
  }

  const occurredAt = raw.occurredAt?.trim();
  if (occurredAt && Number.isNaN(Date.parse(occurredAt))) {
    return null;
  }

  return {
    eventType,
    occurredAt: occurredAt
      ? new Date(occurredAt).toISOString()
      : new Date().toISOString(),
    path: truncate(raw.path, MAX_STRING_LENGTH),
    locale: truncate(raw.locale, 16),
    productSlug: truncate(raw.productSlug, MAX_STRING_LENGTH),
    searchQuery: truncate(raw.searchQuery, MAX_SEARCH_QUERY_LENGTH),
    metadata: sanitizeMetadata(raw.metadata),
  };
}

export function parseRecordVisitorEventsPayload(
  raw: unknown,
): RecordVisitorEventsPayload {
  if (!raw || typeof raw !== "object") {
    throw new Error("Invalid payload");
  }

  const payload = raw as RecordVisitorEventsPayload;
  if (!isValidVisitorId(payload.visitorId)) {
    throw new Error("Invalid visitorId");
  }

  if (!Array.isArray(payload.events) || payload.events.length === 0) {
    throw new Error("events required");
  }

  if (payload.events.length > MAX_EVENTS_PER_BATCH) {
    throw new Error("Too many events in batch");
  }

  const events = payload.events
    .map((event) => sanitizeVisitorEvent(event))
    .filter((event): event is VisitorEventInput => event !== null);

  if (events.length === 0) {
    throw new Error("No valid events");
  }

  return {
    visitorId: payload.visitorId,
    ip: truncate(payload.ip, 45),
    userAgent: truncate(payload.userAgent, MAX_STRING_LENGTH),
    locale: truncate(payload.locale, 16),
    referralCode: truncate(payload.referralCode, 32),
    utmSource: truncate(payload.utmSource, 128),
    utmMedium: truncate(payload.utmMedium, 128),
    utmCampaign: truncate(payload.utmCampaign, 128),
    referrer:
      payload.referrer === undefined
        ? undefined
        : (truncate(String(payload.referrer), MAX_STRING_LENGTH) ?? ""),
    siteHost: truncate(payload.siteHost, 253),
    events,
  };
}

export function getMinuteBucket(isoDate = new Date().toISOString()): number {
  return Math.floor(new Date(isoDate).getTime() / 60000);
}

export function getEventExpiresAtSeconds(
  occurredAt: string,
  ttlDays = EVENT_TTL_DAYS,
): number {
  const expiresMs =
    new Date(occurredAt).getTime() + ttlDays * 24 * 60 * 60 * 1000;
  return Math.floor(expiresMs / 1000);
}

/** Session TTL from lastSeenAt; aligned with VisitorEvent retention */
export function getSessionExpiresAtSeconds(
  lastSeenAt: string,
  ttlDays = EVENT_TTL_DAYS,
): number {
  return getEventExpiresAtSeconds(lastSeenAt, ttlDays);
}

export function dedupeEventsWithinBatch(
  events: VisitorEventInput[],
): VisitorEventInput[] {
  const seen = new Set<string>();
  const result: VisitorEventInput[] = [];

  for (const event of events) {
    const minuteBucket = getMinuteBucket(event.occurredAt);
    const key = [
      event.eventType,
      event.path ?? "",
      event.productSlug ?? "",
      minuteBucket,
    ].join("#");

    if (event.eventType === "PAGE_VIEW" && seen.has(key)) {
      continue;
    }

    seen.add(key);
    result.push(event);
  }

  return result;
}
