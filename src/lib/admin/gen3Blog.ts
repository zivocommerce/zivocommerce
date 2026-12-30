import { requireRichText } from "../richText/policy";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

type Localized = Record<string, string>;

export type AdminBlogCategory = {
  id: string;
  slug: string;
  fullPath: string;
  name: Localized;
  description: Localized | null;
  parentId: string | null;
  imageKey: string | null;
  sortOrder: number;
  isActive: boolean;
  seoTitle: Localized | null;
  seoDescription: Localized | null;
};

export type AdminBlogPost = {
  slug: string;
  language: string;
  title: string;
  content: string;
  excerpt: string | null;
  categoryId: string;
  coverImageKey: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  tags: string[];
  viewCount: number;
  updatedAt: string;
};

type CategoryInput = Omit<
  AdminBlogCategory,
  | "id"
  | "name"
  | "description"
  | "imageKey"
  | "seoTitle"
  | "seoDescription"
  | "isActive"
> & {
  name: string;
  description: string | null;
  imageKey?: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  isActive?: boolean;
};

type PostInput = Omit<AdminBlogPost, "viewCount" | "updatedAt">;

const CATEGORY_FIELDS =
  "id,slug,fullPath:full_path,name,description,parentId:parent_id,imageKey:image_key,sortOrder:sort_order,isActive:is_active,seoTitle:seo_title,seoDescription:seo_description";
const POST_FIELDS =
  "slug,language,title,content,excerpt,categoryId:category_id,coverImageKey:cover_image_key,seoTitle:seo_title,seoDescription:seo_description,isPublished:is_published,publishedAt:published_at,tags,viewCount:view_count,updatedAt:updated_at";
const POST_LIST_FIELDS =
  "slug,language,title,isPublished:is_published,publishedAt:published_at,viewCount:view_count,updatedAt:updated_at";
export type AdminBlogPostListRow = Pick<
  AdminBlogPost,
  | "slug"
  | "language"
  | "title"
  | "isPublished"
  | "publishedAt"
  | "viewCount"
  | "updatedAt"
>;

function posts() {
  return getGen3BrowserClient().from("blog_posts");
}
function categories() {
  return getGen3BrowserClient().from("blog_categories");
}

export async function listAdminBlogCategories() {
  const items: AdminBlogCategory[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await categories()
      .select(CATEGORY_FIELDS)
      .order("sort_order", { ascending: false })
      .order("id")
      .range(offset, offset + size - 1)
      .overrideTypes<AdminBlogCategory[], { merge: false }>();
    if (error) throw error;
    items.push(...data);
    if (data.length < size) return items;
  }
}

export async function getAdminBlogCategory(id: string) {
  const { data, error } = await categories()
    .select(CATEGORY_FIELDS)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<AdminBlogCategory | null, { merge: false }>();
  if (error) throw error;
  return data;
}

function localized(value: string | null): Localized | null {
  return value === null ? null : (JSON.parse(value) as Localized);
}

export async function saveAdminBlogCategory(input: CategoryInput, id?: string) {
  const row = {
    slug: input.slug,
    name: localized(input.name),
    full_path: input.fullPath,
    parent_id: input.parentId,
    description: localized(input.description),
    image_key: input.imageKey ?? null,
    sort_order: input.sortOrder,
    is_active: input.isActive ?? true,
    seo_title: localized(input.seoTitle),
    seo_description: localized(input.seoDescription),
  };
  const query = id
    ? categories().update(row).eq("id", id)
    : categories().insert(row);
  const { error } = await query.select("id").single();
  if (error) throw error;
}

export async function deleteAdminBlogCategory(id: string) {
  const { error } = await categories()
    .delete()
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw error;
}

export async function listAdminBlogPosts(
  language: string,
  offset: number,
  size: number,
) {
  const { data, error, count } = await posts()
    .select(POST_LIST_FIELDS, { count: "exact" })
    .eq("language", language)
    .order("updated_at", { ascending: false })
    .order("slug")
    .range(offset, offset + size - 1)
    .overrideTypes<AdminBlogPostListRow[], { merge: false }>();
  if (error) throw error;
  const total = count ?? 0;
  return {
    data,
    total,
    nextOffset: offset + data.length < total ? offset + data.length : null,
  };
}

export async function listAdminBlogPostSlugs(language: string) {
  const items: Array<{ slug: string; language: string }> = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await posts()
      .select("slug,language")
      .eq("language", language)
      .order("slug")
      .range(offset, offset + size - 1);
    if (error) throw error;
    items.push(...data);
    if (data.length < size) return items;
  }
}

export async function getAdminBlogPost(slug: string, language: string) {
  const { data, error } = await posts()
    .select(POST_FIELDS)
    .eq("slug", slug)
    .eq("language", language)
    .maybeSingle()
    .overrideTypes<AdminBlogPost | null, { merge: false }>();
  if (error) throw error;
  return data;
}

export async function saveAdminBlogPost(input: PostInput, create: boolean) {
  const content = requireRichText(input.content);
  const values = {
    title: input.title,
    content,
    excerpt: input.excerpt,
    category_id: input.categoryId,
    cover_image_key: input.coverImageKey,
    seo_title: input.seoTitle,
    seo_description: input.seoDescription,
    is_published: input.isPublished,
    published_at: input.publishedAt,
    tags: input.tags,
  };
  const query = create
    ? posts().insert({ ...values, slug: input.slug, language: input.language })
    : posts()
        .update(values)
        .eq("slug", input.slug)
        .eq("language", input.language);
  const { error } = await query.select("slug").single();
  if (error) throw error;
}

export async function deleteAdminBlogPost(slug: string, language: string) {
  const { error } = await posts()
    .delete()
    .eq("slug", slug)
    .eq("language", language)
    .select("slug")
    .single();
  if (error) throw error;
}
