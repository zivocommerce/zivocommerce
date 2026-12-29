import { readGen3Taxonomy } from "@/lib/catalog/gen3Taxonomy.server";
import { listGen3Catalog } from "@/lib/catalog/gen3Catalog.server";
import { getActivePromotions } from "@/lib/data/promotions";
import { displayCatalogCard } from "@/lib/data/catalogProductDisplay";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import { storefrontList } from "@/lib/data/storefrontRead";

export type StorefrontTag = {
  slug: string;
  name: string;
  description: string;
  color?: string;
  sortOrder: number;
};

export async function getAllTags(locale: string): Promise<StorefrontTag[]> {
  const lang = localeToLang(locale);
  return storefrontList("getAllTags error:", async () =>
    (await readGen3Taxonomy("catalog_tags")).map((row) => ({
      slug: row.slug,
      name: resolveLocalizedText(row.name, lang),
      description: resolveLocalizedText(row.description, lang),
      color: row.color ?? undefined,
      sortOrder: row.sort_order,
    })),
  );
}

export async function getTagBySlug(slug: string, locale: string) {
  const [row] = await readGen3Taxonomy("catalog_tags", slug);
  if (!row) return null;
  const lang = localeToLang(locale);
  return {
    slug: row.slug,
    name: resolveLocalizedText(row.name, lang),
    description: resolveLocalizedText(row.description, lang),
    color: row.color ?? undefined,
    seoTitle: resolveLocalizedText(row.seo_title, lang),
    seoDescription: resolveLocalizedText(row.seo_description, lang),
  };
}

export async function getProductsByTag(slug: string, locale: string) {
  const lang = localeToLang(locale);
  return storefrontList("getProductsByTag error:", async () => {
    const promotions = await getActivePromotions();
    return (await listGen3Catalog({ field: "tag_slug", slug }))
      .map((row) => displayCatalogCard(row, lang, promotions))
      .sort((a, b) => (b.stock ?? 0) - (a.stock ?? 0));
  });
}
