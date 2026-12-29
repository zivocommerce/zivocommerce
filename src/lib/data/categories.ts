import { readGen3Taxonomy } from "@/lib/catalog/gen3Taxonomy.server";
import { listGen3Catalog } from "@/lib/catalog/gen3Catalog.server";
import { getActivePromotions } from "@/lib/data/promotions";
import { displayCatalogCard } from "@/lib/data/catalogProductDisplay";
import {
  childCategoriesOf,
  collectDescendantCategorySlugs,
} from "@/lib/catalog/categoryTree";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import { storefrontList } from "@/lib/data/storefrontRead";

export type StorefrontCategory = {
  slug: string;
  parentSlug: string | null;
  sortOrder: number;
  name: string;
  description: string;
  image: string;
  children: StorefrontCategory[];
};

async function categoryTree(locale: string): Promise<StorefrontCategory[]> {
  const lang = localeToLang(locale);
  const rows = await readGen3Taxonomy("catalog_categories");
  const categories: StorefrontCategory[] = rows.map((row) => {
    const name = resolveLocalizedText(row.name, lang);
    return {
      slug: row.slug,
      parentSlug: row.parent_slug,
      sortOrder: row.sort_order,
      name,
      description: resolveLocalizedText(row.description, lang),
      image: getCachedCdnImageUrl(row.image_key, name),
      children: [],
    };
  });
  for (const category of categories) {
    category.children = childCategoriesOf(categories, category.slug);
  }
  return categories;
}

export async function getCategories(locale: string) {
  return storefrontList("getCategories error:", async () =>
    (await categoryTree(locale)).filter(
      ({ parentSlug }) => parentSlug === null,
    ),
  );
}

export async function getCategoryChildren(parentSlug: string, locale: string) {
  return storefrontList("getCategoryChildren error:", async () =>
    childCategoriesOf(await categoryTree(locale), parentSlug),
  );
}

export async function getCategoryBySlug(slug: string, locale: string) {
  const [row] = await readGen3Taxonomy("catalog_categories", slug);
  if (!row) return null;
  const lang = localeToLang(locale);
  const name = resolveLocalizedText(row.name, lang);
  return {
    slug: row.slug,
    name,
    description: resolveLocalizedText(row.description, lang),
    image: row.image_key ? getCachedCdnImageUrl(row.image_key, name) : null,
    seoTitle: resolveLocalizedText(row.seo_title, lang),
    seoDescription: resolveLocalizedText(row.seo_description, lang),
  };
}

export async function getProductsByCategory(
  categorySlug: string,
  locale: string,
) {
  return storefrontList("getProductsByCategory error:", async () => {
    const rows = await readGen3Taxonomy("catalog_categories");
    const tree = rows.map(({ slug, parent_slug }) => ({
      slug,
      parentSlug: parent_slug,
    }));
    const slugs = collectDescendantCategorySlugs(tree, categorySlug);
    const promotions = await getActivePromotions();
    const groups = await Promise.all(
      slugs.map((slug) => listGen3Catalog({ field: "category_slug", slug })),
    );
    const lang = localeToLang(locale);
    return groups
      .flat()
      .map((row) => displayCatalogCard(row, lang, promotions))
      .sort((a, b) => (b.stock ?? 0) - (a.stock ?? 0));
  });
}
