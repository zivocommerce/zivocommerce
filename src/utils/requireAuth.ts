import { localizedPath, DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

const RETURN_PATH_KEY = "zivo-return-trail";

export async function isUserAuthenticated(): Promise<boolean> {
  try {
    const { data, error } = await getGen3BrowserClient().auth.getSession();
    return !error && Boolean(data?.session);
  } catch {
    return false;
  }
}

export const LOGIN_PATH = "/login";
export const LOGIN_SIGN_UP_PATH = "/login?mode=signUp";

export function saveAuthRedirectPath(path: string) {
  localStorage.setItem(RETURN_PATH_KEY, path);
}

/** Store the current URL so login/sign-up can return here afterwards. */
export function rememberCurrentPathForLogin() {
  if (typeof window === "undefined") return;
  saveAuthRedirectPath(window.location.pathname);
}

function isDefaultLocalePrefixed(path: string): boolean {
  const prefix = `/${DEFAULT_URL_LOCALE}`;
  return path === prefix || path.startsWith(`${prefix}/`);
}

function isAllowedReturnPath(path: string, locale: string): boolean {
  if (!path.startsWith("/") || path.startsWith("//")) return false;
  if (path.includes("://")) return false;

  const prefixed = `/${locale}/`;
  if (path === `/${locale}` || path.startsWith(prefixed)) return true;

  // Prefixed default locale is the same storefront as unprefixed /.
  if (locale === DEFAULT_URL_LOCALE && isDefaultLocalePrefixed(path)) {
    return true;
  }

  // Default locale uses unprefixed paths (/checkout, /products, …).
  if (locale === DEFAULT_URL_LOCALE) {
    const first = path.split("/").filter(Boolean)[0];
    // Reject paths that look like another storefront locale prefix.
    if (
      first &&
      /^[a-z]{2}$/i.test(first) &&
      first.toLowerCase() !== DEFAULT_URL_LOCALE
    ) {
      return false;
    }
    return true;
  }

  return false;
}

function normalizeStoredReturnPath(path: string, locale: string): string {
  if (locale === DEFAULT_URL_LOCALE && isDefaultLocalePrefixed(path)) {
    const prefix = `/${DEFAULT_URL_LOCALE}`;
    const rest = path === prefix ? "/" : path.slice(prefix.length) || "/";
    return localizedPath(DEFAULT_URL_LOCALE, rest);
  }
  return path;
}

/** Read post-login destination without clearing stored path. */
export function peekLoginReturnPath(locale: string): {
  destination: string;
  hasSavedReturn: boolean;
} {
  const redirectPath = localStorage.getItem(RETURN_PATH_KEY);
  if (redirectPath && isAllowedReturnPath(redirectPath, locale)) {
    return {
      destination: normalizeStoredReturnPath(redirectPath, locale),
      hasSavedReturn: true,
    };
  }
  return {
    destination: localizedPath(locale, "/profile"),
    hasSavedReturn: false,
  };
}

/** Read and clear post-login destination. */
export function consumeLoginReturnPath(locale: string): string {
  const { destination } = peekLoginReturnPath(locale);
  localStorage.removeItem(RETURN_PATH_KEY);
  return destination;
}

/** Save return path before showing login prompt or redirecting. */
export function prepareLoginRedirect(returnPath: string) {
  saveAuthRedirectPath(returnPath);
}
