export const CHECKOUT_CONFIG_KEYS = {
  guestEnabled: "checkout.guest.enabled",
} as const;

export const CHECKOUT_PUBLIC_CONFIG_KEYS = [
  CHECKOUT_CONFIG_KEYS.guestEnabled,
] as const;

export function parseGuestCheckoutEnabled(
  value: string | null | undefined,
): boolean {
  return value?.trim().toLowerCase() === "true";
}
