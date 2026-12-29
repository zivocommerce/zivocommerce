import { readCatalogPage } from "@/lib/catalog/gen3Catalog.server";
import { getActivePromotions } from "@/lib/data/promotions";
import { displayCatalogCard } from "@/lib/data/catalogProductDisplay";
import { localeToLang } from "@/i18n/locales";
import {
  RELATED_PRODUCT_LIMIT,
  RELATED_PRODUCT_MIN,
  pickRelatedProductSlugs,
  type RelatedSource,
} from "@/lib/catalog/relatedProducts";
import { storefrontList } from "@/lib/data/storefrontRead";

export type RelatedProductsQuery = {
  locale: string;
  excludeSlug: string;
  categorySlug?: string | null;
  brandSlug?: string | null;
  tagSlugs?: Array<string | null | undefined>;
};

export async function getRelatedProducts({
  locale,
  excludeSlug,
  categorySlug,
  brandSlug,
  tagSlugs = [],
}: RelatedProductsQuery) {
  return storefrontList("getRelatedProducts error:", async () => {
    const tags = [
      ...new Set(tagSlugs.flatMap((slug) => slug?.trim() || [])),
    ].slice(0, 2);
    const sources: Array<{
      field: "category_slug" | "brand_slug" | "tag_slug";
      source: RelatedSource;
      slug: string;
    }> = tags.map((slug) => ({ field: "tag_slug", source: "tag", slug }));
    if (categorySlug)
      sources.push({
        field: "category_slug",
        source: "category",
        slug: categorySlug,
      });
    if (brandSlug)
      sources.push({ field: "brand_slug", source: "brand", slug: brandSlug });

    const groups = await Promise.all(
      sources.map(async ({ field, source, slug }) => ({
        source,
        products: await readCatalogPage({ related: { field, slug } }),
      })),
    );
    const bySlug = new Map(
      groups.flatMap(({ products }) =>
        products.map((product) => [product.slug, product] as const),
      ),
    );
    const slugs = pickRelatedProductSlugs(
      groups.flatMap(({ products, source }) =>
        products.map(({ slug, sort_order }) => ({
          slug,
          sortOrder: sort_order,
          source,
        })),
      ),
      excludeSlug,
      RELATED_PRODUCT_LIMIT,
    );
    if (slugs.length < RELATED_PRODUCT_MIN) return [];

    const promotions = await getActivePromotions();
    const language = localeToLang(locale);
    return slugs.flatMap((slug) => {
      const product = bySlug.get(slug);
      return product ? [displayCatalogCard(product, language, promotions)] : [];
    });
  });
}
