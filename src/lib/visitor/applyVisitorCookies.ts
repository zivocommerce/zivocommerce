import { NextRequest, NextResponse } from "next/server";
import {
  VISITOR_ID_COOKIE,
  VISITOR_ID_MAX_AGE_DAYS,
  VISITOR_UTM_COOKIES,
} from "@/config/visitorTracking";
import {
  COOKIE_CONSENT_COOKIE,
  hasGrantedConsentFromCookieValue,
} from "@/lib/privacy/analyticsConsent";
import { fetchCookieConsentConfigForMiddleware } from "@/lib/privacy/fetchCookieConsentConfig";

export type ApplyVisitorCookiesOptions = {
  /** When false, skip zivo-anon-mark / UTM analytics cookies. */
  allowAnalyticsCookies?: boolean;
};

export function applyVisitorCookies(
  request: NextRequest,
  response: NextResponse,
  options?: ApplyVisitorCookiesOptions,
): NextResponse {
  if (options?.allowAnalyticsCookies === false) {
    return response;
  }

  const maxAge = VISITOR_ID_MAX_AGE_DAYS * 24 * 60 * 60;
  const cookieOptions = {
    maxAge,
    sameSite: "lax" as const,
    path: "/",
  };

  const existingVisitorId = request.cookies.get(VISITOR_ID_COOKIE)?.value;
  if (!existingVisitorId) {
    response.cookies.set(VISITOR_ID_COOKIE, crypto.randomUUID(), cookieOptions);
  }

  const utmParams = [
    { param: "utm_source", cookie: VISITOR_UTM_COOKIES.source },
    { param: "utm_medium", cookie: VISITOR_UTM_COOKIES.medium },
    { param: "utm_campaign", cookie: VISITOR_UTM_COOKIES.campaign },
  ] as const;

  for (const { param, cookie } of utmParams) {
    const existing = request.cookies.get(cookie)?.value;
    const value = request.nextUrl.searchParams.get(param)?.trim();
    if (!value) continue;
    if (!existing) {
      response.cookies.set(cookie, value.slice(0, 128), cookieOptions);
    }
  }

  return response;
}

/** Whether middleware may set first-party analytics cookies on this request. */
export async function shouldAllowAnalyticsCookies(
  request: NextRequest,
): Promise<boolean> {
  const config = await fetchCookieConsentConfigForMiddleware();
  if (!config.enabled) return true;

  return hasGrantedConsentFromCookieValue(
    request.cookies.get(COOKIE_CONSENT_COOKIE)?.value,
  );
}
