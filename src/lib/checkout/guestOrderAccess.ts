import { v4 as uuidv4 } from "uuid";
import { localizedPath } from "@/i18n/localizedPath";

const GUEST_SESSION_KEY = "zivo-anon-hold";
const GUEST_ORDER_TOKEN_PREFIX = "zivo-anon-purchase-";

export function guestOrderTokenStorageKey(orderId: string): string {
  return `${GUEST_ORDER_TOKEN_PREFIX}${orderId}`;
}

export function getOrCreateGuestSessionId(): string {
  const existing = localStorage.getItem(GUEST_SESSION_KEY);
  if (existing) return existing;
  const created = uuidv4();
  localStorage.setItem(GUEST_SESSION_KEY, created);
  return created;
}

export function saveGuestOrderToken(orderId: string, token: string): void {
  sessionStorage.setItem(guestOrderTokenStorageKey(orderId), token);
}

export function readGuestOrderToken(orderId: string): string | null {
  return sessionStorage.getItem(guestOrderTokenStorageKey(orderId));
}

export type GuestOrderCreatePayload = {
  orderId?: string;
  orderNumber?: string;
  total?: number;
  discount?: number;
  guestAccessToken?: string;
  idempotentReplay?: boolean;
};

export type ResolvedGuestOrderCreate =
  | {
      status: "ready";
      orderId?: string;
      orderNumber?: string;
      total?: number;
      discount?: number;
      guestAccessToken: string;
    }
  | { status: "missing-token" };

/**
 * A completed guest order can be replayed, but the raw access token is only
 * returned once. Without a token already in this browser, payment cannot start.
 */
export function resolveGuestOrderCreateResult(
  result: GuestOrderCreatePayload,
  savedToken: string | null,
): ResolvedGuestOrderCreate {
  const fromResponse = result.guestAccessToken?.trim() ?? "";
  const fromBrowser =
    !fromResponse && result.orderId ? (savedToken?.trim() ?? "") : "";
  const guestAccessToken = fromResponse || fromBrowser;
  if (!guestAccessToken) {
    return { status: "missing-token" };
  }
  return {
    status: "ready",
    orderId: result.orderId,
    orderNumber: result.orderNumber,
    total: result.total,
    discount: result.discount,
    guestAccessToken,
  };
}

export function guestOrderPath(
  locale: string,
  orderId: string,
  token: string,
): string {
  return `${localizedPath(locale, `/orders/guest/${orderId}`)}?token=${encodeURIComponent(token)}`;
}

export function guestOrderAccessUrl(
  locale: string,
  orderId: string,
  token: string,
): string {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}${guestOrderPath(locale, orderId, token)}`;
}

export function orderReturnPath(
  locale: string,
  orderId: string,
  query?: string,
): string {
  const token = readGuestOrderToken(orderId);
  if (token) {
    return guestOrderPath(locale, orderId, token);
  }
  const base = localizedPath(locale, `/orders/${orderId}`);
  return query ? `${base}?${query}` : base;
}
