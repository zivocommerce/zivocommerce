import { isShippingCountryAllowed } from "@/config/shippingCountries";

export type CheckoutAddressPick = {
  id: string;
  country?: string | null;
  isDefaultShipping?: boolean | null;
  isDefaultBilling?: boolean | null;
};

export function pickCheckoutAddress<T extends CheckoutAddressPick>(
  addresses: T[],
  options: {
    preferredId?: string;
    allowedCodes: string[] | null | undefined;
    role: "shipping" | "billing";
  },
): T | undefined {
  if (addresses.length === 0) return undefined;

  const shippable =
    options.role === "shipping"
      ? addresses.filter((addr) =>
          isShippingCountryAllowed(addr.country || "", options.allowedCodes),
        )
      : addresses;
  const pool = shippable.length > 0 ? shippable : addresses;

  if (options.preferredId) {
    const preferred = pool.find((addr) => addr.id === options.preferredId);
    if (preferred) return preferred;
  }

  const flagged =
    options.role === "shipping"
      ? pool.find((addr) => addr.isDefaultShipping)
      : pool.find((addr) => addr.isDefaultBilling);
  return flagged ?? pool[0];
}
