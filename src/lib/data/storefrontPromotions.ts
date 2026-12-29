import { DEFAULT_PROMOTION_SLUG } from "@/lib/kit/defaultPromotion";
import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";
import { cache } from "react";
import { catalogDataApi } from "@/lib/catalog/gen3DataApi";

type Offer = {
  id: string;
  slug: string;
  name: Record<string, string>;
  start_date: string;
  end_date: string;
  product_slugs: string[];
  variant_rules: Record<string, unknown>;
};

async function readOffers(slug: string | null, offset = 0): Promise<Offer[]> {
  const query = new URLSearchParams({
    limit: "100",
    offset: String(offset),
    order: "slug.asc",
  });
  query.set(
    "select",
    "id,slug,name,start_date,end_date,product_slugs,variant_rules",
  );
  query.set("promotion_type", "eq.ITEM_PERCENTAGE");
  if (slug !== null) query.set("slug", "eq." + slug);
  const response = await catalogDataApi("catalog_promotions", {
    query,
  });
  if (!response.ok)
    throw new Error("Storefront promotion lookup failed: " + response.status);
  const offers: Offer[] = await response.json();
  const slugs = [...new Set(offers.flatMap((offer) => offer.product_slugs))];
  const products: {
    slug: string;
    variants: { id: string }[];
    sort_order: number;
  }[] = [];
  for (let i = 0; i < slugs.length; i += 40) {
    const result = await catalogDataApi("catalog_products", {
      query: new URLSearchParams({
        select: "slug,sort_order,variants:catalog_variants(id)",
        slug: "in.(" + slugs.slice(i, i + 40).join(",") + ")",
      }),
    });
    if (!result.ok)
      throw new Error("Promotion product lookup failed: " + result.status);
    products.push(...(await result.json()));
  }
  products.sort(
    (a, b) => b.sort_order - a.sort_order || a.slug.localeCompare(b.slug),
  );
  return offers.map((offer) => {
    const eligible = new Set(offer.product_slugs);
    return {
      ...offer,
      product_slugs: products
        .filter(
          (p) =>
            eligible.has(p.slug) &&
            p.variants.some(
              (v) =>
                Object.hasOwn(offer.variant_rules, v.id) ||
                Object.hasOwn(offer.variant_rules, "product:" + p.slug),
            ),
        )
        .map((p) => p.slug),
    };
  });
}

export const getStorefrontPromotion = cache(
  async (slug: string) => (await readOffers(slug))[0] ?? null,
);

export async function promotionLinks() {
  const links = new Map<string, string>();
  for (let offset = 0; ; offset += 100) {
    const page = await readOffers(null, offset);
    for (const row of page)
      if (row.product_slugs.length) links.set(row.id, row.slug);
    if (page.length < 100) return links;
  }
}

export async function endedPromotionLink() {
  try {
    const offer = await getStorefrontPromotion(DEFAULT_PROMOTION_SLUG);
    if (offer?.product_slugs.length) {
      return {
        path: "/promotions/" + DEFAULT_PROMOTION_SLUG,
        label: "viewOffers",
      } as const;
    }
  } catch (error) {
    rethrowStorefrontCacheSignal(error);
    console.error("Default promotion lookup failed", error);
  }
  return { path: "/products", label: "viewProducts" } as const;
}
