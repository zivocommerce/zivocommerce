import { catalogBackendConfigured, catalogDataApi } from "./gen3DataApi";

type Localized = Record<string, string>;
type Metadata = {
  slug: string;
  name: Localized;
  description: Localized | null;
  seo_title: Localized | null;
  seo_description: Localized | null;
  sort_order: number;
};

type Taxonomy = {
  catalog_brands: Metadata & { logo: string | null; website: string | null };
  catalog_categories: Metadata & {
    parent_slug: string | null;
    image_key: string | null;
  };
  catalog_tags: Metadata & { color: string | null };
};

const PAGE_SIZE = 100;
const METADATA = "slug,name,description,seo_title,seo_description,sort_order";
const SELECTION = {
  catalog_brands: METADATA + ",logo,website",
  catalog_categories: METADATA + ",parent_slug,image_key",
  catalog_tags: METADATA + ",color",
};

export async function readGen3Taxonomy<K extends keyof Taxonomy>(
  resource: K,
  slug?: string,
): Promise<Taxonomy[K][]> {
  if (!catalogBackendConfigured()) return [];
  const entries: Taxonomy[K][] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const query = new URLSearchParams({
      select: SELECTION[resource],
      is_active: "eq.true",
      order: "sort_order.desc,slug.asc",
      offset: String(offset),
      limit: String(slug === undefined ? PAGE_SIZE : 1),
    });
    if (slug !== undefined) query.set("slug", `eq.${slug}`);
    const response = await catalogDataApi(resource, { query });
    if (!response.ok)
      throw new Error(`Taxonomy read failed (HTTP ${response.status})`);
    const page: Taxonomy[K][] = await response.json();
    entries.push(...page);
    if (slug !== undefined || page.length < PAGE_SIZE) return entries;
  }
}
