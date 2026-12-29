import { readGen3Taxonomy } from "@/lib/catalog/gen3Taxonomy.server";
import { listGen3Catalog } from "@/lib/catalog/gen3Catalog.server";
import { getActivePromotions } from "@/lib/data/promotions";
import { displayCatalogCard } from "@/lib/data/catalogProductDisplay";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import { storefrontList } from "@/lib/data/storefrontRead";

export async function getAllBrands(locale: string) {
  const lang = localeToLang(locale);
  return storefrontList("getAllBrands error:", async () =>
    (await readGen3Taxonomy("catalog_brands")).map((row) => {
      const name = resolveLocalizedText(row.name, lang);
      return {
        slug: row.slug,
        name,
        description: resolveLocalizedText(row.description, lang),
        logo: row.logo ? getCachedCdnImageUrl(row.logo, name) : null,
        website: row.website,
        sortOrder: row.sort_order,
      };
    }),
  );
}

export async function getBrandBySlug(slug: string, locale: string) {
  const [row] = await readGen3Taxonomy("catalog_brands", slug);
  if (!row) return null;
  const lang = localeToLang(locale);
  const name = resolveLocalizedText(row.name, lang);
  return {
    slug: row.slug,
    name,
    website: row.website,
    logo: row.logo ? getCachedCdnImageUrl(row.logo, name) : null,
    description: resolveLocalizedText(row.description, lang),
    seoTitle: resolveLocalizedText(row.seo_title, lang) || undefined,
    seoDescription:
      resolveLocalizedText(row.seo_description, lang) || undefined,
  };
}

export async function getProductsByBrand(slug: string, locale: string) {
  const lang = localeToLang(locale);
  return storefrontList("getProductsByBrand error:", async () => {
    const promotions = await getActivePromotions();
    return (await listGen3Catalog({ field: "brand_slug", slug }))
      .map((row) => displayCatalogCard(row, lang, promotions))
      .sort((a, b) => (b.stock ?? 0) - (a.stock ?? 0));
  });
}
