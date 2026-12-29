import { v4 as uuidv4 } from "uuid";
import { getReferralCodeFromCookie, isValidReferralCode } from "./referral";
import {
  VISITOR_ID_COOKIE,
  VISITOR_ID_MAX_AGE_DAYS,
  VISITOR_FLUSH_DEBOUNCE_MS,
  VISITOR_MAX_QUEUE_SIZE,
  VISITOR_REFERRER_CAPTURED_KEY,
  VISITOR_UTM_COOKIES,
  type VisitorTrackEvent,
} from "@/config/visitorTracking";
import { readDocumentCookie } from "@/utils/browserCookies";
import { siteConfig } from "@/config/site.config";
import { canCollectAnalytics } from "@/lib/privacy/analyticsConsent";
import { sanitizeExternalLink } from "@/config/fulfillment";

function siteHostFromConfig(): string | undefined {
  try {
    return new URL(siteConfig.url).hostname
      .replace(/^www\./i, "")
      .toLowerCase();
  } catch {
    return undefined;
  }
}

export function getVisitorIdFromCookie(): string | undefined {
  return readDocumentCookie(VISITOR_ID_COOKIE);
}

function writeClientCookie(name: string, value: string, maxAgeDays: number) {
  if (typeof document === "undefined") return;
  const maxAge = maxAgeDays * 24 * 60 * 60;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

/**
 * When consent was required, middleware may not have set analytics cookies yet.
 * Create them on the client once collection is allowed.
 */
export function ensureVisitorAnalyticsCookies() {
  if (typeof window === "undefined") return;

  if (!getVisitorIdFromCookie()) {
    // Analytics must not interrupt storefront interactions if storage or Web Crypto is unavailable.
    try {
      writeClientCookie(VISITOR_ID_COOKIE, uuidv4(), VISITOR_ID_MAX_AGE_DAYS);
    } catch {
      return;
    }
  }

  const params = new URLSearchParams(window.location.search);
  const utmPairs = [
    { param: "utm_source", cookie: VISITOR_UTM_COOKIES.source },
    { param: "utm_medium", cookie: VISITOR_UTM_COOKIES.medium },
    { param: "utm_campaign", cookie: VISITOR_UTM_COOKIES.campaign },
  ] as const;

  for (const { param, cookie } of utmPairs) {
    const value = params.get(param)?.trim();
    if (!value || readDocumentCookie(cookie)) continue;
    writeClientCookie(cookie, value.slice(0, 128), VISITOR_ID_MAX_AGE_DAYS);
  }
}

export function getUtmFromCookies() {
  return {
    utmSource: readDocumentCookie(VISITOR_UTM_COOKIES.source),
    utmMedium: readDocumentCookie(VISITOR_UTM_COOKIES.medium),
    utmCampaign: readDocumentCookie(VISITOR_UTM_COOKIES.campaign),
  };
}

export function getTrackingContext(locale?: string) {
  const referralFromCookie = getReferralCodeFromCookie();
  const utm = getUtmFromCookies();

  return {
    locale,
    referralCode: referralFromCookie,
    ...utm,
  };
}

export function extractProductSlugFromPath(
  pathname: string,
): string | undefined {
  // Storefront detail route is /{locale}/product/{slug} (singular).
  const match = pathname.match(/\/product\/([^/?#]+)/);
  return match?.[1];
}

export function shouldTrackPath(pathname: string): boolean {
  if (!pathname || pathname.startsWith("/api")) return false;
  if (pathname.includes("/admin")) return false;
  return true;
}

export function buildTrackPayload(
  events: VisitorTrackEvent[],
  locale?: string,
  referrer?: string,
) {
  const context = getTrackingContext(locale);
  const referralCode =
    context.referralCode && isValidReferralCode(context.referralCode)
      ? context.referralCode
      : getReferralCodeFromCookie();

  const payload: {
    events: VisitorTrackEvent[];
    locale?: string;
    referralCode?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
    referrer?: string;
    siteHost?: string;
  } = {
    events,
    locale: context.locale,
    referralCode:
      referralCode && isValidReferralCode(referralCode)
        ? referralCode
        : undefined,
    utmSource: context.utmSource,
    utmMedium: context.utmMedium,
    utmCampaign: context.utmCampaign,
    siteHost: siteHostFromConfig(),
  };

  if (referrer !== undefined) {
    payload.referrer = referrer;
  }

  return payload;
}

/** Captured on first report; empty string means direct visit */
export function consumeFirstTouchReferrer(): string | undefined {
  if (typeof sessionStorage === "undefined") return undefined;
  if (sessionStorage.getItem(VISITOR_REFERRER_CAPTURED_KEY) === "1") {
    return undefined;
  }
  sessionStorage.setItem(VISITOR_REFERRER_CAPTURED_KEY, "1");
  return (document.referrer || "").slice(0, 500);
}

const queue: VisitorTrackEvent[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;

function takeQueuedEvents(): VisitorTrackEvent[] {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  return queue.splice(0, queue.length);
}

function postTrackBody(
  body: string,
  options?: { unload?: boolean },
): Promise<Response> | undefined {
  const fetchTrack = () =>
    fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
      credentials: "same-origin",
    });

  if (!options?.unload) {
    return fetchTrack();
  }

  // Unload: prefer text/plain sendBeacon (Firefox-friendly). Do NOT also fetch
  // the same batch — that would double-count PAGE_VIEW. Fall back to keepalive
  // fetch only when beacon is unavailable or returns false.
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.sendBeacon === "function"
  ) {
    try {
      const sent = navigator.sendBeacon(
        "/api/track",
        new Blob([body], { type: "text/plain;charset=UTF-8" }),
      );
      if (sent) return undefined;
    } catch {
      // fall through to fetch
    }
  }

  try {
    void fetchTrack();
  } catch {
    // ignore — page is unloading
  }
  return undefined;
}

function postTrackPayload(
  batch: VisitorTrackEvent[],
  locale?: string,
  options?: { unload?: boolean },
): Promise<Response> | undefined {
  const referrer = consumeFirstTouchReferrer();
  const body = JSON.stringify(buildTrackPayload(batch, locale, referrer));
  return postTrackBody(body, options);
}

export function enqueueVisitorEvent(event: VisitorTrackEvent) {
  if (typeof window === "undefined") return;
  if (!canCollectAnalytics()) return;

  ensureVisitorAnalyticsCookies();

  queue.push({
    ...event,
    occurredAt: event.occurredAt ?? new Date().toISOString(),
  });

  if (queue.length >= VISITOR_MAX_QUEUE_SIZE) {
    void flushVisitorEvents(event.locale);
    return;
  }

  if (flushTimer) {
    clearTimeout(flushTimer);
  }

  flushTimer = setTimeout(() => {
    void flushVisitorEvents(event.locale);
  }, VISITOR_FLUSH_DEBOUNCE_MS);
}

export async function flushVisitorEvents(locale?: string) {
  if (typeof window === "undefined" || flushing || queue.length === 0) {
    return;
  }

  flushing = true;
  const batch = takeQueuedEvents();

  try {
    await postTrackPayload(batch, locale);
  } catch (error) {
    console.debug("visitor track flush failed:", error);
  } finally {
    flushing = false;
  }
}

/**
 * Unload-safe flush: not blocked by an in-flight flush.
 * Uses fetch keepalive + text/plain sendBeacon (Firefox-friendly).
 */
export function flushVisitorEventsOnLeave(locale?: string) {
  if (typeof window === "undefined" || queue.length === 0) {
    return;
  }
  if (!canCollectAnalytics()) {
    queue.splice(0, queue.length);
    return;
  }

  const batch = takeQueuedEvents();
  try {
    void postTrackPayload(batch, locale, { unload: true });
  } catch (error) {
    console.debug("visitor track leave flush failed:", error);
  }
}

export function trackVisitorEvent(event: VisitorTrackEvent) {
  enqueueVisitorEvent(event);
}

/**
 * Bypass the event queue / flushing lock and ping the session immediately.
 * Used for periodic heartbeats and tab-close so Firefox cannot drop the ping
 * while another flush is in flight.
 */
export function sendSessionPing(pathname: string, locale?: string) {
  if (typeof window === "undefined" || !shouldTrackPath(pathname)) return;
  if (!canCollectAnalytics()) return;

  ensureVisitorAnalyticsCookies();
  if (!getVisitorIdFromCookie()) return;

  const body = JSON.stringify(
    buildTrackPayload(
      [
        {
          eventType: "SESSION_HEARTBEAT",
          path: pathname,
          locale,
          occurredAt: new Date().toISOString(),
        },
      ],
      locale,
    ),
  );

  try {
    void postTrackBody(body, { unload: true });
  } catch (error) {
    console.debug("visitor session ping failed:", error);
  }
}

/** Queue a heartbeat (for leave flush together with other pending events). */
export function trackSessionHeartbeat(pathname: string, locale?: string) {
  if (!shouldTrackPath(pathname)) return;

  trackVisitorEvent({
    eventType: "SESSION_HEARTBEAT",
    path: pathname,
    locale,
  });
}

export function trackPageView(pathname: string, locale?: string) {
  if (!shouldTrackPath(pathname)) return;

  trackVisitorEvent({
    eventType: "PAGE_VIEW",
    path: pathname,
    locale,
  });

  const productSlug = extractProductSlugFromPath(pathname);
  if (productSlug) {
    trackVisitorEvent({
      eventType: "PRODUCT_VIEW",
      path: pathname,
      locale,
      productSlug,
    });
  }

  const searchMatch = pathname.match(/\/search\/([^/?#]+)/);
  if (searchMatch?.[1]) {
    try {
      const searchQuery = decodeURIComponent(searchMatch[1]).slice(0, 100);
      if (searchQuery) {
        trackVisitorEvent({
          eventType: "SEARCH",
          path: pathname,
          locale,
          searchQuery,
        });
      }
    } catch {
      // ignore malformed search path
    }
  }
}

export function trackSearch(query: string, pathname: string, locale?: string) {
  const trimmed = query.trim();
  if (!trimmed || !shouldTrackPath(pathname)) return;

  trackVisitorEvent({
    eventType: "SEARCH",
    path: pathname,
    locale,
    searchQuery: trimmed.slice(0, 100),
  });
}

export function trackAddToCart(
  productSlug: string,
  pathname: string,
  locale?: string,
) {
  trackVisitorEvent({
    eventType: "ADD_TO_CART",
    path: pathname,
    locale,
    productSlug,
  });
}

export function trackRemoveFromCart(
  productSlug: string,
  pathname: string,
  locale?: string,
) {
  trackVisitorEvent({
    eventType: "REMOVE_FROM_CART",
    path: pathname,
    locale,
    productSlug,
  });
}

export function trackCheckoutStart(pathname: string, locale?: string) {
  trackVisitorEvent({
    eventType: "CHECKOUT_START",
    path: pathname,
    locale,
  });
}

export function trackExternalClick(input: {
  productSlug: string;
  href: string;
  pathname: string;
  locale?: string;
  variantId?: string | null;
  variantLabel?: string | null;
}) {
  const href = sanitizeExternalLink(input.href);
  const productSlug = input.productSlug.trim();
  if (!href || !productSlug || !shouldTrackPath(input.pathname)) return;

  const metadata: Record<string, string> = { href };
  const variantId = input.variantId?.trim();
  const variantLabel = input.variantLabel?.trim();
  if (variantId) metadata.variantId = variantId.slice(0, 80);
  if (variantLabel) metadata.variantLabel = variantLabel.slice(0, 80);

  trackVisitorEvent({
    eventType: "EXTERNAL_CLICK",
    path: input.pathname,
    locale: input.locale,
    productSlug,
    metadata,
  });
  flushVisitorEventsOnLeave(input.locale);
}
