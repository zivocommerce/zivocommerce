import { readDocumentCookie } from "@/utils/browserCookies";

export const COOKIE_CONSENT_COOKIE = "zivo-privacy-ack";
export const COOKIE_CONSENT_GRANTED = "granted";
export const ANALYTICS_CONSENT_CHANGED_EVENT = "zivo-privacy-ack-updated";

export const COOKIE_CONSENT_MAX_AGE_DAYS = 365;

export type ConsentStatus = "granted" | "unknown";

type ConsentGateState = {
  ready: boolean;
  required: boolean;
};

let gateState: ConsentGateState = {
  ready: false,
  required: false,
};

function writeDocumentCookie(name: string, value: string, maxAgeDays: number) {
  if (typeof document === "undefined") return;

  const maxAge = maxAgeDays * 24 * 60 * 60;
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : "";
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
}

export function getConsentStatus(): ConsentStatus {
  const value = readDocumentCookie(COOKIE_CONSENT_COOKIE);
  if (value === COOKIE_CONSENT_GRANTED) return "granted";
  return "unknown";
}

export function hasGrantedConsent(): boolean {
  return getConsentStatus() === "granted";
}

export function isCookieConsentRequiredFromConfig(enabled: boolean): boolean {
  return enabled;
}

/**
 * Configure whether the storefront requires Accept before analytics.
 * Call after public config is loaded (or when consent is granted).
 */
export function configureAnalyticsConsentGate(options: { required: boolean }) {
  gateState = {
    ready: true,
    required: options.required,
  };
  dispatchConsentChanged();
}

export function isAnalyticsConsentGateReady(): boolean {
  return gateState.ready;
}

export function isCookieConsentRequired(): boolean {
  return gateState.ready && gateState.required;
}

/**
 * Whether first-party track + GA may run.
 * - Gate not ready: false (wait for config; avoids leaking when consent is on)
 * - Consent not required: true
 * - Consent required: only after Accept
 */
export function canCollectAnalytics(): boolean {
  if (!gateState.ready) return false;
  if (!gateState.required) return true;
  return hasGrantedConsent();
}

export function grantConsent() {
  writeDocumentCookie(
    COOKIE_CONSENT_COOKIE,
    COOKIE_CONSENT_GRANTED,
    COOKIE_CONSENT_MAX_AGE_DAYS,
  );
  dispatchConsentChanged();
}

function dispatchConsentChanged() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(ANALYTICS_CONSENT_CHANGED_EVENT));
}

export function subscribeAnalyticsConsentChanged(listener: () => void) {
  if (typeof window === "undefined") {
    return () => {};
  }

  window.addEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, listener);
  return () => {
    window.removeEventListener(ANALYTICS_CONSENT_CHANGED_EVENT, listener);
  };
}

/** Server/middleware: read consent cookie from a request-like cookie bag. */
export function hasGrantedConsentFromCookieValue(
  value: string | undefined | null,
): boolean {
  return value === COOKIE_CONSENT_GRANTED;
}
