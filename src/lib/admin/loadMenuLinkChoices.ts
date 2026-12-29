import { listAdminPromotions, type AdminPromotion } from "./gen3Promotions";
import { listAdminTaxonomy } from "@/lib/admin/gen3Taxonomy";
import { listAdminProductIndex } from "@/lib/admin/gen3Products";
import {
  listAdminBlogCategories,
  listAdminBlogPosts,
} from "@/lib/admin/gen3Blog";
import { getInstalledLanguageCodes } from "@/i18n/localeRegistry";

export type NamedChoice = {
  slug: string;
  name: unknown;
};

export type TitledChoice = {
  slug: string;
  title: string;
  language: string;
};

export type MenuLinkCatalog = {
  promotions: AdminPromotion[];
  categories: NamedChoice[];
  brands: NamedChoice[];
  tags: NamedChoice[];
  products: NamedChoice[];
  blogCategories: NamedChoice[];
  posts: TitledChoice[];
};

function named(rows: { slug: string; name?: unknown }[]): NamedChoice[] {
  return rows
    .filter((row) => row.slug)
    .map((row) => ({ slug: row.slug, name: row.name }));
}

async function listMenuBlogPosts(): Promise<TitledChoice[]> {
  const rows = await Promise.all(
    getInstalledLanguageCodes().map(async (language) => {
      const entries: TitledChoice[] = [];
      let offset: number | null = 0;
      while (offset !== null) {
        const page = await listAdminBlogPosts(language, offset, 100);
        entries.push(...page.data);
        offset = page.nextOffset;
      }
      return entries;
    }),
  );
  return rows.flat();
}

/** Catalog rows the menu link picker can point at. */
export async function loadMenuLinkChoices(): Promise<MenuLinkCatalog> {
  const settled = await Promise.allSettled([
    listAdminTaxonomy("categories"),
    listAdminTaxonomy("brands"),
    listAdminTaxonomy("tags"),
    listAdminProductIndex(),
    listAdminBlogCategories(),
    listMenuBlogPosts(),
    listAdminPromotions(),
  ]);
  const failure = settled.find((result) => result.status === "rejected");
  if (
    failure?.status === "rejected" &&
    settled.every((result) => result.status === "rejected")
  ) {
    throw failure.reason;
  }
  const valueOf = <T>(result: PromiseSettledResult<T[]>): T[] =>
    result.status === "fulfilled" ? result.value : [];
  const categories = valueOf(settled[0]);
  const brands = valueOf(settled[1]);
  const tags = valueOf(settled[2]);
  const products = valueOf(settled[3]);
  const blogCategories = valueOf(settled[4]);
  const posts = valueOf(settled[5]);

  return {
    promotions: valueOf(settled[6]).filter(
      (p) => p.promotionType === "ITEM_PERCENTAGE",
    ),
    categories: named(categories),
    brands: named(brands),
    tags: named(tags),
    products: named(products),
    blogCategories: named(blogCategories),
    posts: posts
      .filter((row) => row.slug && row.language)
      .map((row) => ({
        slug: row.slug,
        title: row.title,
        language: row.language,
      })),
  };
}
