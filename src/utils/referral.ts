import { readDocumentCookie } from "@/utils/browserCookies";

export const REFERRAL_COOKIE = "zivo-invite-tag";
/** Last-click cookie used for order commission attribution at checkout. */
export const CHECKOUT_REFERRAL_COOKIE = "zivo-settle-invite";
export const REFERRAL_COOKIE_MAX_AGE_DAYS = 60;
export const REFERRAL_CODE_PATTERN = /^[A-Za-z0-9]{8}$/;

export function isValidReferralCode(
  code: string | null | undefined,
): code is string {
  return !!code && REFERRAL_CODE_PATTERN.test(code);
}

export function getReferralCodeFromCookie(): string | undefined {
  const value = readDocumentCookie(REFERRAL_COOKIE);
  return isValidReferralCode(value) ? value : undefined;
}

export function getOrderReferralCodeFromCookie(): string | undefined {
  const value = readDocumentCookie(CHECKOUT_REFERRAL_COOKIE);
  return isValidReferralCode(value) ? value : undefined;
}

/** Homepage referral URL. Omit locale so middleware can pick the visitor's language. */
export function buildReferralLink(baseUrl: string, code: string): string {
  const url = new URL(baseUrl);
  url.searchParams.set("ref", code);
  return url.toString();
}

/** Share link for the current page; appends ref when the user has a referral code. */
export function buildPageShareLink(
  pageUrl: string,
  referralCode?: string | null,
): string {
  const url = new URL(pageUrl);
  if (isValidReferralCode(referralCode)) {
    url.searchParams.set("ref", referralCode);
  }
  return url.toString();
}

export function stripReferralParam(url: string): string {
  const parsed = new URL(url);
  parsed.searchParams.delete("ref");
  return parsed.toString();
}

export function isSamePageUrl(a: string, b: string): boolean {
  try {
    return stripReferralParam(a) === stripReferralParam(b);
  } catch {
    return false;
  }
}

export function selectionLooksLikePageUrl(
  selection: string,
  pageUrl: string,
): boolean {
  const trimmed = selection.trim();
  if (!trimmed) return false;

  try {
    if (isSamePageUrl(trimmed, pageUrl)) return true;

    const page = new URL(pageUrl);
    if (
      trimmed === page.pathname ||
      trimmed === `${page.pathname}${page.search}`
    ) {
      return true;
    }

    return trimmed.startsWith(page.origin) && isSamePageUrl(trimmed, pageUrl);
  } catch {
    return false;
  }
}

export function getReferralShareTargets(link: string, message: string) {
  const payload = `${message}\n${link}`;
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(payload)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`,
    twitter: `https://twitter.com/intent/tweet?text=${encodeURIComponent(message)}&url=${encodeURIComponent(link)}`,
    email: `mailto:?subject=${encodeURIComponent(message)}&body=${encodeURIComponent(payload)}`,
  };
}

export function setReferralCookie(code: string): void {
  if (typeof document === "undefined") return;

  const maxAge = REFERRAL_COOKIE_MAX_AGE_DAYS * 24 * 60 * 60;
  document.cookie = `${REFERRAL_COOKIE}=${encodeURIComponent(code)}; max-age=${maxAge}; path=/; samesite=lax`;
}

export function setOrderReferralCookie(code: string): void {
  if (typeof document === "undefined") return;

  const maxAge = REFERRAL_COOKIE_MAX_AGE_DAYS * 24 * 60 * 60;
  document.cookie = `${CHECKOUT_REFERRAL_COOKIE}=${encodeURIComponent(code)}; max-age=${maxAge}; path=/; samesite=lax`;
}

/** Registration: first-touch. Order: last-click via zivo-settle-invite. */
export function captureReferralFromUrl(): void {
  if (typeof document === "undefined") return;

  const ref = new URLSearchParams(window.location.search).get("ref");
  if (!isValidReferralCode(ref)) return;

  if (!getReferralCodeFromCookie()) {
    setReferralCookie(ref);
  }
  setOrderReferralCookie(ref);
}
