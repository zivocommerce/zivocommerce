import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

type Localized = Record<string, string>;
type CommonTaxonomy = {
  name: Localized;
  description: Localized | null;
  sortOrder: number;
  isActive: boolean;
};
type SlugTaxonomy = CommonTaxonomy & {
  slug: string;
  seoTitle: Localized | null;
  seoDescription: Localized | null;
};

export type AdminCategory = SlugTaxonomy & {
  fullPath: string;
  parentSlug: string | null;
  imageKey: string | null;
  returnPolicy: "STANDARD" | "NOT_RETURNABLE";
};
export type AdminBrand = SlugTaxonomy & {
  logo: string | null;
  website: string | null;
};
export type AdminTag = SlugTaxonomy & { color: string | null };
export type AdminBrandGroup = CommonTaxonomy & {
  id: string;
  createdAt: string;
};

type TaxonomyRows = {
  categories: AdminCategory;
  brands: AdminBrand;
  tags: AdminTag;
  brandGroups: AdminBrandGroup;
};
type Resource = keyof TaxonomyRows;

const RESOURCES = {
  categories: "catalog_categories",
  brands: "catalog_brands",
  tags: "catalog_tags",
  brandGroups: "catalog_brand_groups",
} as const;
const COMMON = "name,description,sortOrder:sort_order,isActive:is_active";
const SLUG_FIELDS =
  "slug,seoTitle:seo_title,seoDescription:seo_description," + COMMON;
const SELECTION = {
  categories:
    SLUG_FIELDS +
    ",fullPath:full_path,parentSlug:parent_slug,imageKey:image_key,returnPolicy:return_policy",
  brands: SLUG_FIELDS + ",logo,website",
  tags: SLUG_FIELDS + ",color",
  brandGroups: "id,createdAt:created_at," + COMMON,
};

function table(resource: Resource) {
  return getGen3BrowserClient().from(RESOURCES[resource]);
}

function keyColumn(resource: Resource) {
  return resource === "brandGroups" ? "id" : "slug";
}

export async function listAdminTaxonomy<K extends Resource>(resource: K) {
  const rows: TaxonomyRows[K][] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await table(resource)
      .select(SELECTION[resource])
      .order("sort_order", { ascending: false })
      .order(keyColumn(resource))
      .range(offset, offset + size - 1)
      .overrideTypes<TaxonomyRows[K][], { merge: false }>();
    if (error) throw error;
    rows.push(...data);
    if (data.length < size) return rows;
  }
}

export async function getAdminTaxonomy<K extends Resource>(
  resource: K,
  key: string,
) {
  const { data, error } = await table(resource)
    .select(SELECTION[resource])
    .eq(keyColumn(resource), key)
    .maybeSingle()
    .overrideTypes<TaxonomyRows[K] | null, { merge: false }>();
  if (error) throw error;
  return data;
}

type CommonInput = {
  name: string;
  description?: string | null;
  sortOrder?: number | null;
  isActive?: boolean | null;
};
type SlugInput = CommonInput & {
  slug: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
};
type CategoryInput = SlugInput & {
  imageKey?: string | null;
  parentSlug?: string | null;
  returnPolicy?: AdminCategory["returnPolicy"];
};
type TagInput = SlugInput & { color?: string | null };
type BrandInput = SlugInput & { logo?: string | null; website?: string | null };

function localized(value: string | null | undefined): Localized | null {
  return value ? (JSON.parse(value) as Localized) : null;
}

function basic(input: CommonInput) {
  return {
    name: localized(input.name),
    description: localized(input.description),
    sort_order: input.sortOrder ?? 0,
    is_active: input.isActive ?? true,
  };
}

function slugFields(input: SlugInput) {
  return {
    ...basic(input),
    slug: input.slug,
    seo_title: localized(input.seoTitle),
    seo_description: localized(input.seoDescription),
  };
}

async function writeTaxonomy(
  resource: Exclude<Resource, "brands">,
  row: Record<string, unknown>,
  key?: string,
) {
  const query =
    key !== undefined
      ? table(resource).update(row).eq(keyColumn(resource), key)
      : table(resource).insert(row);
  const { error } = await query.select(keyColumn(resource)).single();
  if (error) throw error;
}

export function saveAdminCategory(input: CategoryInput, editing = false) {
  return writeTaxonomy(
    "categories",
    {
      ...slugFields(input),
      parent_slug: input.parentSlug ?? null,
      image_key: input.imageKey ?? null,
      return_policy: input.returnPolicy ?? "STANDARD",
    },
    editing ? input.slug : undefined,
  );
}

export function saveAdminTag(input: TagInput, editing = false) {
  return writeTaxonomy(
    "tags",
    { ...slugFields(input), color: input.color ?? null },
    editing ? input.slug : undefined,
  );
}

export function saveAdminBrandGroup(input: CommonInput, id?: string) {
  return writeTaxonomy("brandGroups", basic(input), id);
}

export async function saveAdminBrand(
  input: BrandInput,
  ids: string[],
  editing = false,
) {
  const { error } = await getGen3BrowserClient().rpc("save_catalog_brand", {
    mode: editing ? "update" : "create",
    brand: {
      ...slugFields(input),
      logo: input.logo ?? null,
      website: input.website ?? null,
    },
    group_ids: ids,
  });
  if (error) throw error;
}

export async function addAdminBrandGroups(slug: string, ids: string[]) {
  if (ids.length === 0) return;
  const { error } = await getGen3BrowserClient().rpc(
    "add_catalog_brand_groups",
    {
      brand_key: slug,
      group_ids: ids,
    },
  );
  if (error) throw error;
}

export async function getAdminBrandGroupIds(slug: string) {
  const ids: string[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await getGen3BrowserClient()
      .from("catalog_brand_group_members")
      .select("brand_group_id")
      .eq("brand_slug", slug)
      .order("brand_group_id")
      .range(offset, offset + size - 1);
    if (error) throw error;
    ids.push(...data.map(({ brand_group_id }) => String(brand_group_id)));
    if (data.length < size) return ids;
  }
}

export async function deleteAdminTaxonomy(resource: Resource, key: string) {
  const field = keyColumn(resource);
  const { error } = await table(resource)
    .delete()
    .eq(field, key)
    .select(field)
    .single();
  if (error) throw error;
}
