import {
  getGen3BrowserClient,
  getGen3User,
} from "@/lib/auth/gen3BrowserClient";
import type { CatalogProduct } from "@/lib/catalog/gen3Catalog.server";
import { setGen3CartQuantity } from "@/lib/commerce/gen3Checkout";
import { productVariantKey } from "@/utils/cartWishlistKey";
import { trackAddToCart } from "@/utils/visitorTrackingClient";
import { notifyCartUpdated } from "@/utils/cartEvents";
import { isProductAvailableForPurchase } from "@/lib/product/productSaleSchedule";
import { isExternalFulfillment } from "@/config/fulfillment";

const CART_STORAGE_KEY = "zivo-bag-hold";

interface LocalCartItem {
  productSlug: string;
  variantId: string;
  quantity: number;
  addedAt: string;
}

export type CartLineItem = {
  owner?: string;
  productSlug: string;
  variantId: string;
  quantity: number;
};

export type EnrichedCartItem = {
  id: string;
  owner?: string;
  productSlug: string;
  variantId: string;
  quantity: number;
  isInvalid?: boolean;
  outOfStock?: boolean;
  saleNotStarted?: boolean;
  saleStartAt?: string | null;
  stock?: number;
  soldIndividually?: boolean;
  product?: {
    name: unknown;
    imageKeys?: string[] | null;
    fulfillmentType?: string | null;
  };
  variant?: {
    price: unknown;
    salePrice?: unknown | null;
    attributes: unknown;
    stock?: number;
  };
};

async function fetchCartProduct(slug: string): Promise<CatalogProduct | null> {
  if (!slug) return null;
  const response = await fetch(
    `/api/catalog?slug=${encodeURIComponent(slug)}`,
    { cache: "no-store" },
  );
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Unable to read cart catalog");
  return response.json();
}

async function listAuthenticatedCartItems(): Promise<CartLineItem[]> {
  const client = getGen3BrowserClient();
  const lines: CartLineItem[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await client
      .from("cart_items")
      .select(
        "owner_id,variant_id,quantity,variant:catalog_variants(product_slug)",
      )
      .order("variant_id")
      .range(offset, offset + size - 1)
      .overrideTypes<
        Array<{
          owner_id: string;
          variant_id: string;
          quantity: number;
          variant: { product_slug: string } | null;
        }>,
        { merge: false }
      >();
    if (error) throw error;
    lines.push(
      ...data.map((line) => ({
        owner: line.owner_id,
        variantId: line.variant_id,
        productSlug: line.variant?.product_slug ?? "",
        quantity: line.quantity,
      })),
    );
    if (data.length < size) return lines;
  }
}

export async function listCartLineItems(options?: {
  authenticated?: boolean;
}): Promise<CartLineItem[]> {
  const authenticated = options?.authenticated ?? Boolean(await getGen3User());
  return authenticated ? listAuthenticatedCartItems() : getLocalCart();
}

export async function getCartCount(): Promise<number> {
  return (await listCartLineItems()).reduce(
    (sum, item) => sum + item.quantity,
    0,
  );
}

function cartLineId(line: CartLineItem): string {
  return productVariantKey(line.productSlug, line.variantId);
}

export function cartLineStubs(lines: CartLineItem[]): EnrichedCartItem[] {
  return lines.map((line) => ({ ...line, id: cartLineId(line) }));
}

export async function enrichCartLineItems(
  lines: CartLineItem[],
): Promise<EnrichedCartItem[]> {
  const slugs = [...new Set(lines.map((line) => line.productSlug))];
  const products = new Map(
    await Promise.all(
      slugs.map(async (slug) => [slug, await fetchCartProduct(slug)] as const),
    ),
  );
  return lines.map((line) => {
    const product = products.get(line.productSlug);
    const variant = product?.variants.find(({ id }) => id === line.variantId);
    return {
      ...line,
      id: cartLineId(line),
      isInvalid:
        !product || !variant || isExternalFulfillment(product.fulfillment_type),
      outOfStock: !variant || variant.stock < 1,
      saleNotStarted: Boolean(
        product &&
        !isProductAvailableForPurchase({
          isPublished: true,
          saleStartAt: product.sale_start_at,
        }),
      ),
      saleStartAt: product?.sale_start_at,
      stock: variant?.stock ?? 0,
      soldIndividually: variant?.sold_individually,
      product: product
        ? {
            name: product.name,
            imageKeys: product.image_keys,
            fulfillmentType: product.fulfillment_type,
          }
        : undefined,
      variant: variant
        ? {
            price: variant.price,
            attributes: variant.attributes,
            stock: variant.stock,
          }
        : undefined,
    };
  });
}

export async function loadEnrichedCartItems(): Promise<EnrichedCartItem[]> {
  return enrichCartLineItems(await listCartLineItems());
}

export function getLocalCart(): LocalCartItem[] {
  try {
    const rows: LocalCartItem[] = JSON.parse(
      localStorage.getItem(CART_STORAGE_KEY) ?? "[]",
    );
    return rows.filter(
      (row) =>
        row.productSlug &&
        row.variantId &&
        Number.isInteger(row.quantity) &&
        row.quantity > 0 &&
        row.quantity <= 999,
    );
  } catch {
    return [];
  }
}

export function saveLocalCart(items: LocalCartItem[]) {
  localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
}

export function clearGuestLocalCart() {
  localStorage.removeItem(CART_STORAGE_KEY);
}

export function removeGuestCartQuantities(
  purchased: Array<{
    productSlug: string;
    variantId: string;
    quantity: number;
  }>,
) {
  const remaining = getLocalCart()
    .map((line) => {
      const bought = purchased.find(
        (item) =>
          item.variantId === line.variantId &&
          item.productSlug === line.productSlug,
      );
      if (!bought) return line;
      const quantity = line.quantity - bought.quantity;
      return quantity > 0 ? { ...line, quantity } : null;
    })
    .filter((line): line is LocalCartItem => line !== null);
  saveLocalCart(remaining);
}

export async function updateGen3CartLine(variantId: string, quantity: number) {
  const result = await setGen3CartQuantity(
    getGen3BrowserClient(),
    variantId,
    quantity,
  );
  if (result.error) throw result.error;
}

export async function addToCart(
  productSlug: string,
  variantId: string,
  quantity: number,
) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 999) {
    return { success: false, error: "INVALID_QUANTITY" };
  }
  try {
    const product = await fetchCartProduct(productSlug);
    if (!product) return { success: false, error: "PRODUCT_UNAVAILABLE" };
    if (isExternalFulfillment(product.fulfillment_type)) {
      return { success: false, error: "EXTERNAL_PRODUCT" };
    }
    if (
      !isProductAvailableForPurchase({
        isPublished: true,
        saleStartAt: product.sale_start_at,
      })
    ) {
      return { success: false, error: "SALE_NOT_STARTED" };
    }

    const variant = product.variants.find(({ id }) => id === variantId);
    if (!variant) return { success: false, error: "VARIANT_UNAVAILABLE" };
    if (variant.stock < 1) return { success: false, error: "OUT_OF_STOCK" };
    const added = variant.sold_individually ? 1 : quantity;

    if (await getGen3User()) {
      const result = await getGen3BrowserClient().rpc("add_cart_quantity", {
        target_variant: variantId,
        added,
      });
      if (result.error || result.data !== "OK") {
        return {
          success: false,
          error: result.error?.message ?? String(result.data),
        };
      }
    } else {
      const items = getLocalCart();
      const existing = items.find((item) => item.variantId === variantId);
      if (existing && variant.sold_individually)
        return { success: false, error: "SOLD_INDIVIDUALLY" };
      if ((existing?.quantity ?? 0) + added > Math.min(999, variant.stock)) {
        return { success: false, error: "OUT_OF_STOCK" };
      }
      if (existing) existing.quantity += added;
      else
        items.push({
          productSlug,
          variantId,
          quantity: added,
          addedAt: new Date().toISOString(),
        });
      saveLocalCart(items);
    }

    notifyCartUpdated({ ackedShift: added, reloadRows: true });
    trackAddToCart(productSlug, window.location.pathname);
    return { success: true };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

export async function mergeLocalCartToServer(): Promise<void> {
  const items = getLocalCart();
  if (!items.length) return;
  try {
    if (!(await getGen3User())) return;
    const remaining: LocalCartItem[] = [];
    for (const item of items) {
      const result = await getGen3BrowserClient().rpc("add_cart_quantity", {
        target_variant: item.variantId,
        added: item.quantity,
        guest_merge: true,
      });
      if (result.error || result.data !== "OK") remaining.push(item);
    }
    saveLocalCart(remaining);
    notifyCartUpdated({ reloadRows: true });
  } catch (error) {
    console.error("Failed to merge cart:", error);
  }
}
