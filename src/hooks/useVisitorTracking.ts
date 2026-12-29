"use client";

import { useEffect, useRef } from "react";
import { useParams, usePathname } from "next/navigation";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import {
  VISITOR_HEARTBEAT_EARLY_COUNT,
  VISITOR_HEARTBEAT_FIRST_MS,
  VISITOR_HEARTBEAT_INTERVAL_MS,
} from "@/config/visitorTracking";
import {
  ensureVisitorAnalyticsCookies,
  flushVisitorEventsOnLeave,
  getVisitorIdFromCookie,
  sendSessionPing,
  trackPageView,
  trackSessionHeartbeat,
} from "@/utils/visitorTrackingClient";
import { useAnalyticsConsentGate } from "@/hooks/useAnalyticsConsentGate";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

/**
 * Prefer the address-bar path so an internal rewrite to `/{defaultLocale}/...`
 * does not split default-locale pageviews into two series. Falls back to usePathname.
 */
function trackingPathname(nextPathname: string, locale?: string): string {
  if (typeof window !== "undefined" && window.location?.pathname) {
    return window.location.pathname;
  }
  const prefix = `/${DEFAULT_URL_LOCALE}`;
  if (
    locale === DEFAULT_URL_LOCALE &&
    (nextPathname === prefix || nextPathname.startsWith(`${prefix}/`))
  ) {
    return nextPathname === prefix
      ? "/"
      : nextPathname.slice(prefix.length) || "/";
  }
  return nextPathname;
}

/** One unload-safe request: pending events + a session heartbeat. */
function pingLeave(pathname: string, locale?: string) {
  trackSessionHeartbeat(pathname, locale);
  flushVisitorEventsOnLeave(locale);
}

export function useVisitorTracking(enabled = true) {
  const pathname = usePathname();
  const params = useParams();
  const locale = (params?.locale as string) ?? undefined;
  const { status: authStatus, userId } = useGen3Session();
  const linkedRef = useRef(false);
  const previousPathRef = useRef<string | null>(null);
  const { canCollect } = useAnalyticsConsentGate();

  useEffect(() => {
    if (!enabled || !canCollect) return;
    const path = trackingPathname(pathname, locale);
    if (!path || path.includes("/admin")) return;
    if (previousPathRef.current === path) return;

    previousPathRef.current = path;
    trackPageView(path, locale);
  }, [pathname, locale, canCollect, enabled]);

  useEffect(() => {
    if (!enabled || !canCollect) return;
    const path = trackingPathname(pathname, locale);
    if (!path || path.includes("/admin")) return;

    const beat = () => {
      if (document.visibilityState !== "visible") return;
      sendSessionPing(path, locale);
    };

    // Early: 5s × 2 (at ~5s and ~10s), then every 15s (25s, 40s, …).
    let earlyCount = 0;
    let timeoutId: number | undefined;
    let intervalId: number | undefined;

    const scheduleEarly = () => {
      timeoutId = window.setTimeout(() => {
        beat();
        earlyCount += 1;
        if (earlyCount < VISITOR_HEARTBEAT_EARLY_COUNT) {
          scheduleEarly();
          return;
        }
        intervalId = window.setInterval(beat, VISITOR_HEARTBEAT_INTERVAL_MS);
      }, VISITOR_HEARTBEAT_FIRST_MS);
    };

    scheduleEarly();

    // visibilitychange + pagehide both fire on tab close; send leave once.
    let leaveSent = false;
    const pingLeaveOnce = () => {
      if (leaveSent) return;
      leaveSent = true;
      pingLeave(path, locale);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        pingLeaveOnce();
      }
    };

    const handlePageHide = () => {
      pingLeaveOnce();
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      if (timeoutId != null) window.clearTimeout(timeoutId);
      if (intervalId != null) window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("pagehide", handlePageHide);
      // SPA route change: single batched leave ping (not an extra sendSessionPing).
      pingLeaveOnce();
    };
  }, [pathname, locale, canCollect, enabled]);

  useEffect(() => {
    if (!enabled || !canCollect) return;
    if (authStatus !== "authenticated" || !userId || linkedRef.current) return;

    ensureVisitorAnalyticsCookies();
    const visitorId = getVisitorIdFromCookie();
    if (!visitorId) return;

    linkedRef.current = true;
    void Promise.resolve(
      getGen3BrowserClient().rpc("record_visitor_activity", {
        activity: { visitorId, linkedOwner: userId, events: [] },
      }),
    )
      .then(({ error }) => {
        if (error) linkedRef.current = false;
      })
      .catch(() => {
        linkedRef.current = false;
      });
  }, [authStatus, canCollect, enabled, userId]);
}
