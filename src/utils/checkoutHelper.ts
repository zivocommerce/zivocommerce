type JSONValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JSONValue }
  | JSONValue[];

export interface CheckoutItem {
  id: string;
  productSlug: string;
  variantId: string;
  quantity: number;
  product: {
    name: JSONValue;
    imageKeys?: string[] | null;
    fulfillmentType?: string | null;
  };
  variant: {
    price: JSONValue;
    salePrice?: JSONValue | null;
    attributes: JSONValue;
  };
}

export const CHECKOUT_ITEMS_KEY = "zivo-settle-lines";

export function saveCheckoutItems(items: CheckoutItem[]): void {
  sessionStorage.setItem(CHECKOUT_ITEMS_KEY, JSON.stringify(items));
}

export function getCheckoutItems(): CheckoutItem[] | null {
  const data = sessionStorage.getItem(CHECKOUT_ITEMS_KEY);
  return data ? JSON.parse(data) : null;
}

export function clearCheckoutItems(): void {
  sessionStorage.removeItem(CHECKOUT_ITEMS_KEY);
}

// Only reconcile variants the customer selected before signing in.
export function reconcileCheckoutItems(
  selected: CheckoutItem[],
  cart: { variantId: string; quantity: number }[],
): CheckoutItem[] | null {
  const quantities = new Map(
    cart.map((line) => [line.variantId, line.quantity]),
  );
  if (selected.some((item) => !quantities.has(item.variantId))) return null;
  return selected.map((item) => ({
    ...item,
    quantity: quantities.get(item.variantId)!,
  }));
}
