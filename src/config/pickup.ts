export const PICKUP_CONFIG_KEYS = {
  enabled: "pickup.enabled",
} as const;

/** Storefront courier shipping master switch (default on when unset). */
export const SHIPPING_DELIVERY_CONFIG_KEYS = {
  enabled: "shipping.enabled",
} as const;

export const PICKUP_PUBLIC_CONFIG_KEYS = [PICKUP_CONFIG_KEYS.enabled] as const;

export const SHIPPING_DELIVERY_PUBLIC_CONFIG_KEYS = [
  SHIPPING_DELIVERY_CONFIG_KEYS.enabled,
] as const;

export const DELIVERY_PUBLIC_CONFIG_KEYS = [
  ...SHIPPING_DELIVERY_PUBLIC_CONFIG_KEYS,
  ...PICKUP_PUBLIC_CONFIG_KEYS,
] as const;

export type DeliveryMethod = "SHIPPING" | "PICKUP" | "DIGITAL";

export function parsePickupEnabledValue(
  value: string | null | undefined,
): boolean {
  return value?.trim().toLowerCase() === "true";
}

/** Missing or empty config keeps shipping enabled. */
export function parseShippingEnabledValue(
  value: string | null | undefined,
): boolean {
  if (value == null || value.trim() === "") return true;
  return value.trim().toLowerCase() !== "false";
}

export type PickupPointSnapshot = {
  id: string;
  name: string;
  code?: string | null;
  phone?: string | null;
  country: string;
  province?: string | null;
  city?: string | null;
  district?: string | null;
  addressLine1: string;
  addressLine2?: string | null;
  postalCode?: string | null;
  businessHours?: string | null;
  instructions?: string | null;
};

export function formatPickupPointAddress(
  point: Pick<
    PickupPointSnapshot,
    | "addressLine1"
    | "addressLine2"
    | "district"
    | "city"
    | "province"
    | "postalCode"
    | "country"
  >,
): string {
  return [
    point.addressLine1,
    point.addressLine2,
    point.district,
    point.city,
    point.province,
    point.postalCode,
    point.country,
  ]
    .map((part) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)
    .join(", ");
}
