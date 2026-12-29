import { rethrowStorefrontCacheSignal } from "@/lib/cache/storefrontRevision";
import { getActivePromotions } from "@/lib/data/promotions";
import { displayCatalogCard } from "@/lib/data/catalogProductDisplay";
import { listGen3Catalog } from "@/lib/catalog/gen3Catalog.server";
import { localeToLang } from "@/i18n/locales";
import { getAllBrands } from "@/lib/data/brands";
import { listHomeBlogPosts } from "@/lib/data/content";
import { storefrontList } from "@/lib/data/storefrontRead";
import { siteConfig } from "@/config/site.config";
import { buildHomeProductShelves } from "@/lib/catalog/homeProductShelves";

export async function getHomeProductShelves(locale: string) {
  const lang = localeToLang(locale);
  const empty = { featured: [], sale: [] };

  try {
    const promotions = await getActivePromotions();
    const catalog = await listGen3Catalog();
    const parsed = catalog.map((product) =>
      displayCatalogCard(product, lang, promotions),
    );

    return buildHomeProductShelves(parsed, {
      featuredLimit: siteConfig.pagination.homeProducts,
      saleLimit: siteConfig.pagination.homeProducts,
      saleMin: siteConfig.pagination.homeSaleMin,
    });
  } catch (err) {
    rethrowStorefrontCacheSignal(err);
    console.error("getHomeProductShelves error:", err);
    return empty;
  }
}

export async function getHomeBrands(locale: string, limit = 12) {
  return storefrontList("getHomeBrands error:", async () =>
    (await getAllBrands(locale)).slice(0, limit).map((brand) => ({
      ...brand,
      id: brand.slug,
    })),
  );
}

export function getHomeBlogPosts(
  locale: string,
  limit = siteConfig.pagination.homeBlogPosts,
) {
  return storefrontList("getHomeBlogPosts error:", () =>
    listHomeBlogPosts(locale, limit),
  );
}
