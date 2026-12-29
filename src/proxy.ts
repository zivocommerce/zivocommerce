import createMiddleware from "next-intl/middleware";
import { NextRequest, NextResponse } from "next/server";
import { isBootstrapAllowlistedPath } from "@/config/adminBootstrap";
import { catalogDataApi } from "@/lib/catalog/gen3DataApi";
import { routing } from "@/i18n/routing";
import { localizedPath } from "@/i18n/localizedPath";
import { getInstalledLocalePathPattern } from "@/i18n/localeRegistry";
import { siteConfig } from "@/config/site.config";
import {
  REFERRAL_COOKIE_MAX_AGE_DAYS,
  REFERRAL_COOKIE,
  CHECKOUT_REFERRAL_COOKIE,
  isValidReferralCode,
} from "@/utils/referral";
import {
  applyVisitorCookies,
  shouldAllowAnalyticsCookies,
} from "@/lib/visitor/applyVisitorCookies";
import { ADMIN_RETURN_PATH_HEADER } from "@/lib/admin/adminReturnPath";
import { fetchEnabledLocales } from "@/lib/i18n/fetchEnabledLocales";

const intlMiddleware = createMiddleware(routing);

const LOCALE_PATH_ALT = getInstalledLocalePathPattern();
const DEFAULT_LOCALE = siteConfig.defaultLocale;

const ROOT_STATIC_FILES = new Set([
  "/apple-touch-icon.png",
  "/favicon.ico",
  "/favicon.svg",
  "/robots.txt",
  "/llms.txt",
  "/sitemap.xml",
  "/sitemap.css",
  "/.well-known/ard.json",
  "/.well-known/ai-catalog.json",
]);

const LOCALE_STATIC_FILE_PATTERN = new RegExp(
  `^/(${LOCALE_PATH_ALT})/(apple-touch-icon\\.png|favicon\\.ico|favicon\\.svg|robots\\.txt|llms\\.txt|sitemap\\.xml|sitemap\\.css)$`,
);

/** `/{locale}/.well-known/ard.json` must not become a storefront HTML page. */
const LOCALE_ARD_PATTERN = new RegExp(
  `^/(${LOCALE_PATH_ALT})/(\\.well-known/(?:ard|ai-catalog)\\.json)$`,
);

/** Public `/admin` or a localized `/{locale}/admin` URL. */
const ADMIN_PATH = new RegExp(`^(?:/(${LOCALE_PATH_ALT}))?/admin(/|$)`);

function getPathLocale(pathname: string): string | null {
  const segment = pathname.split("/")[1];
  if (!segment) return null;
  return routing.locales.includes(segment as never) ? segment : null;
}

async function applyReferralCookie(
  request: NextRequest,
  response: NextResponse,
) {
  const ref = request.nextUrl.searchParams.get("ref");
  const allowAnalyticsCookies = await shouldAllowAnalyticsCookies(request);

  if (!isValidReferralCode(ref)) {
    return applyVisitorCookies(request, response, { allowAnalyticsCookies });
  }

  const maxAge = REFERRAL_COOKIE_MAX_AGE_DAYS * 24 * 60 * 60;
  const cookieOptions = {
    maxAge,
    sameSite: "lax" as const,
    path: "/",
  };

  const existingReferral = request.cookies.get(REFERRAL_COOKIE)?.value;
  if (!existingReferral) {
    response.cookies.set(REFERRAL_COOKIE, ref, cookieOptions);
  }

  response.cookies.set(CHECKOUT_REFERRAL_COOKIE, ref, cookieOptions);

  return applyVisitorCookies(request, response, { allowAnalyticsCookies });
}

/** Installed but not enabled storefront locale → defaultLocale (308). */
async function redirectDisabledLocale(
  request: NextRequest,
): Promise<NextResponse | null> {
  const locale = getPathLocale(request.nextUrl.pathname);
  if (!locale) return null;

  // Prefixed admin URLs canonicalise to /admin before this check.
  if (request.nextUrl.pathname.match(ADMIN_PATH)) {
    return null;
  }

  const enabled = await fetchEnabledLocales();
  if (enabled.includes(locale)) return null;

  const rest = request.nextUrl.pathname.slice(locale.length + 1) || "/";
  const url = request.nextUrl.clone();
  url.pathname = localizedPath(DEFAULT_LOCALE, rest);
  return applyReferralCookie(request, NextResponse.redirect(url, 308));
}

async function rewriteAdminPath(request: NextRequest): Promise<NextResponse> {
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set(
    ADMIN_RETURN_PATH_HEADER,
    request.nextUrl.pathname + request.nextUrl.search,
  );
  const rewriteUrl = request.nextUrl.clone();
  rewriteUrl.pathname = `/${DEFAULT_LOCALE}${request.nextUrl.pathname}`;
  return applyReferralCookie(
    request,
    NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    }),
  );
}

export default async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (ROOT_STATIC_FILES.has(pathname)) {
    return NextResponse.next();
  }

  const localeStaticMatch = pathname.match(LOCALE_STATIC_FILE_PATTERN);
  if (localeStaticMatch) {
    return NextResponse.rewrite(
      new URL(`/${localeStaticMatch[2]}`, request.url),
    );
  }

  const localeArdMatch = pathname.match(LOCALE_ARD_PATTERN);
  if (localeArdMatch) {
    return NextResponse.rewrite(new URL(`/${localeArdMatch[2]}`, request.url));
  }

  const disabledLocaleRedirect = await redirectDisabledLocale(request);
  if (disabledLocaleRedirect) {
    return disabledLocaleRedirect;
  }

  // Only the absence of an administrator opens setup. An empty catalog is valid.
  const locale = getPathLocale(pathname);
  const pagePath = locale ? pathname.slice(locale.length + 1) || "/" : pathname;
  if (
    (request.method === "GET" || request.method === "HEAD") &&
    !isBootstrapAllowlistedPath(pagePath) &&
    !pathname.startsWith("/_next/") &&
    !/\.[a-z0-9]+$/i.test(pathname)
  ) {
    const status = await catalogDataApi("rpc/first_catalog_admin_available", {
      body: {},
    });
    if (status.ok && (await status.json().catch(() => null)) === true) {
      const url = new URL(
        localizedPath(locale ?? DEFAULT_LOCALE, "/setup"),
        request.url,
      );
      const response = NextResponse.redirect(url, 307);
      response.headers.set("Cache-Control", "no-store");
      return response;
    }
  }

  const adminMatch = pathname.match(ADMIN_PATH);
  if (adminMatch) {
    const prefixedLocale = adminMatch[1] as string | undefined;
    if (prefixedLocale) {
      const url = request.nextUrl.clone();
      url.pathname = pathname.slice(prefixedLocale.length + 1) || "/admin";
      return await applyReferralCookie(
        request,
        NextResponse.redirect(url, 308),
      );
    }
    return rewriteAdminPath(request);
  }

  const response = await intlMiddleware(request);

  return await applyReferralCookie(request, response);
}

export const config = {
  matcher: [
    "/",
    "/((?!api|_next/static|_next/image|media|public|fonts|frontend|common|data).*)",
  ],
};
