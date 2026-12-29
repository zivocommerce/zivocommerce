import { listGen3Catalog } from "@/lib/catalog/gen3Catalog.server";
import { compareHomeProductMerch } from "@/lib/catalog/homeProductShelves";
import { getActivePromotions } from "@/lib/data/promotions";
import { displayCatalogCard } from "@/lib/data/catalogProductDisplay";
import { storefrontList } from "@/lib/data/storefrontRead";
import { localeToLang } from "@/i18n/locales";

export async function getAllProducts(locale: string) {
  const language = localeToLang(locale);
  return storefrontList("getAllProducts error:", async () => {
    const promotions = await getActivePromotions();
    const catalog = await listGen3Catalog();
    return catalog
      .map((product) => displayCatalogCard(product, language, promotions))
      .sort(compareHomeProductMerch);
  });
}
