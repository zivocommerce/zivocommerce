import {
  getGen3CatalogProductsBySlugs,
  listCatalogSearchEntries,
} from "@/lib/catalog/gen3Catalog.server";
import { getActivePromotions } from "@/lib/data/promotions";
import { displayCatalogCard } from "@/lib/data/catalogProductDisplay";
import { matchesSearchQuery, normalizeSearchText } from "@/lib/kit/searchText";
import { storefrontList } from "@/lib/data/storefrontRead";

export async function searchGen3Products(query: string, language: string) {
  const normalized = normalizeSearchText(query);
  if (!normalized) return [];

  return storefrontList("searchGen3Products error:", async () => {
    const entries = await listCatalogSearchEntries();
    const hits = entries.flatMap((entry) => {
      const names = Object.values(entry.name);
      const tagNames = entry.tags.flatMap(({ tag }) =>
        tag ? Object.values(tag.name) : [],
      );
      const fields = [
        ...names,
        ...Object.values(entry.description ?? {}),
        ...tagNames,
      ];

      if (!matchesSearchQuery(fields.join(" "), normalized)) return [];
      return [
        {
          slug: entry.slug,
          rank: normalizeSearchText([...names, entry.slug].join(" ")),
        },
      ];
    });
    hits.sort(
      (a, b) => a.rank.localeCompare(b.rank) || a.slug.localeCompare(b.slug),
    );
    const promotions = await getActivePromotions();
    const products = await getGen3CatalogProductsBySlugs(
      hits.map(({ slug }) => slug),
    );
    return products.map((product) =>
      displayCatalogCard(product, language, promotions),
    );
  });
}
