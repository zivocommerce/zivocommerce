import {
  getGen3BrowserClient,
  getGen3User,
} from "@/lib/auth/gen3BrowserClient";

type Localized = Record<string, string>;

export type Gen3WishlistRow = {
  variant_id: string;
  product_slug: string;
  note: string;
  variant: {
    price: number;
    stock: number;
    attributes: Record<string, Localized>;
    external_link: string | null;
    product: {
      name: Localized;
      image_keys: string[];
      fulfillment_type: string;
    } | null;
  } | null;
};

function wishlist() {
  return getGen3BrowserClient().from("wishlist_items");
}

export async function addToWishlist(productSlug: string, variantId: string) {
  try {
    if (!(await getGen3User()))
      return { success: false, error: "Not authenticated" };
    if (!variantId) return { success: false, error: "VARIANT_UNAVAILABLE" };
    const { error } = await wishlist().upsert(
      { product_slug: productSlug, variant_id: variantId },
      { onConflict: "owner_id,variant_id", ignoreDuplicates: true },
    );
    return error ? { success: false, error: error.message } : { success: true };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

export async function removeFromWishlist(
  productSlug: string,
  variantId: string,
) {
  try {
    if (!(await getGen3User()))
      return { success: false, error: "Not authenticated" };
    const { error } = await wishlist()
      .delete()
      .eq("variant_id", variantId)
      .eq("product_slug", productSlug);
    return error ? { success: false, error: error.message } : { success: true };
  } catch (error) {
    return { success: false, error: String(error) };
  }
}

export async function saveWishlistNote(variantId: string, note: string) {
  const { data, error } = await wishlist()
    .update({ note })
    .eq("variant_id", variantId)
    .select("variant_id")
    .maybeSingle();
  if (error || !data)
    throw new Error(error?.message ?? "Wishlist item not found");
}

export async function listWishlistPage(after: string | null, limit: number) {
  const query = wishlist()
    .select(
      "product_slug,variant_id,note,variant:catalog_variants(price,stock,attributes,external_link,product:catalog_products(name,image_keys,fulfillment_type))",
    )
    .order("variant_id")
    .limit(limit);
  if (after) query.gt("variant_id", after);

  const { data, error } = await query.overrideTypes<
    Gen3WishlistRow[],
    { merge: false }
  >();
  if (error) throw error;
  return data;
}

export async function checkIsWishlisted(
  productSlug: string,
  variantId: string,
): Promise<boolean> {
  const matches = await checkMultipleWishlisted([
    { slug: productSlug, variantId },
  ]);
  return matches[productSlug] ?? false;
}

export async function checkMultipleWishlisted(
  products: Array<{ slug: string; variantId?: string }>,
): Promise<Record<string, boolean>> {
  if (!(await getGen3User())) return {};
  const ids = [
    ...new Set(
      products.flatMap(({ variantId }) => (variantId ? [variantId] : [])),
    ),
  ];
  const saved = new Set<string>();
  for (let i = 0; i < ids.length; i += 50) {
    const { data, error } = await wishlist()
      .select("variant_id")
      .in("variant_id", ids.slice(i, i + 50));
    if (error) throw error;
    data.forEach(({ variant_id }) => saved.add(variant_id));
  }
  return Object.fromEntries(
    products.map(({ slug, variantId }) => [
      slug,
      Boolean(variantId && saved.has(variantId)),
    ]),
  );
}
