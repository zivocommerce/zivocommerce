import {
  catalogBackendConfigured,
  catalogDataApi,
} from "@/lib/catalog/gen3DataApi";
import { storefrontList } from "@/lib/data/storefrontRead";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import {
  FOOTER_OFFICIAL_SLUGS,
  OFFICIAL_BLOG_CATEGORY_SLUG,
  type FooterPostLink,
} from "@/lib/blog/journalCategories";

type Localized = Record<string, string>;
type BlogCategoryRow = {
  id: string;
  slug: string;
  fullPath: string;
  parentId: string | null;
  name: Localized;
  description: Localized | null;
  imageKey: string | null;
  seoTitle: Localized | null;
  seoDescription: Localized | null;
  sortOrder: number;
  updatedAt: string;
};

export type BlogPostSummary = {
  title: string;
  slug: string;
  excerpt: string | null;
  coverImageKey: string | null;
  publishedAt: string;
  viewCount: number;
  updatedAt: string;
  categoryId: string;
};

type BlogPost = BlogPostSummary & {
  content: string;
  tags: string[];
  seoTitle: string | null;
  seoDescription: string | null;
};

const CATEGORY_FIELDS =
  "id,slug,fullPath:full_path,parentId:parent_id,name,description,imageKey:image_key,seoTitle:seo_title,seoDescription:seo_description,sortOrder:sort_order,updatedAt:updated_at";
const SUMMARY_FIELDS =
  "title,slug,excerpt,coverImageKey:cover_image_key,publishedAt:published_at,viewCount:view_count,updatedAt:updated_at,categoryId:category_id";
const DETAIL_FIELDS =
  SUMMARY_FIELDS +
  ",content,tags,seoTitle:seo_title,seoDescription:seo_description";
const PAGE_SIZE = 100;

async function readBlogRows<T>(
  resource: "blog_categories" | "blog_posts",
  fields: Record<string, string>,
  limit?: number,
): Promise<T[]> {
  if (!catalogBackendConfigured()) return [];
  const rows: T[] = [];
  while (limit === undefined || rows.length < limit) {
    const size = Math.min(
      PAGE_SIZE,
      limit === undefined ? PAGE_SIZE : limit - rows.length,
    );
    const query = new URLSearchParams({
      ...fields,
      offset: String(rows.length),
      limit: String(size),
    });
    const response = await catalogDataApi(resource, { query });
    if (!response.ok)
      throw new Error(`Blog read failed (HTTP ${response.status})`);
    const page: T[] = await response.json();
    rows.push(...page);
    if (page.length < size) break;
  }
  return rows;
}

export async function listBlogCategories(slug?: string) {
  const fields: Record<string, string> = {
    select: CATEGORY_FIELDS,
    is_active: "eq.true",
    order: "sort_order.desc,slug.asc",
  };
  if (slug !== undefined) fields.slug = `eq.${slug}`;
  return readBlogRows<BlogCategoryRow>(
    "blog_categories",
    fields,
    slug === undefined ? undefined : 1,
  );
}

function postFields(locale: string, select: string): Record<string, string> {
  return {
    select,
    language: `eq.${localeToLang(locale)}`,
    is_published: "eq.true",
    order: "published_at.desc,slug.asc",
  };
}

export function listPublishedBlogPosts(
  locale: string,
  options: {
    category?: string;
    excludeCategory?: string;
    limit?: number;
  } = {},
) {
  const fields = postFields(locale, SUMMARY_FIELDS);
  if (options.category) fields.category_id = `eq.${options.category}`;
  else if (options.excludeCategory)
    fields.category_id = `neq.${options.excludeCategory}`;
  return readBlogRows<BlogPostSummary>("blog_posts", fields, options.limit);
}

async function officialCategoryId(): Promise<string | null> {
  const [category] = await listBlogCategories(OFFICIAL_BLOG_CATEGORY_SLUG);
  return category?.id ?? null;
}

export async function listJournalBlogPosts(
  locale: string,
  options: { limit?: number } = {},
) {
  const excludeCategory = await officialCategoryId();
  return listPublishedBlogPosts(locale, {
    ...options,
    ...(excludeCategory ? { excludeCategory } : {}),
  });
}

export async function getBlogData(locale: string) {
  const [rows, posts] = await Promise.all([
    storefrontList("listBlogCategories error:", () => listBlogCategories()),
    storefrontList("listJournalBlogPosts error:", () =>
      listJournalBlogPosts(locale),
    ),
  ]);
  const lang = localeToLang(locale);
  const categories = rows.map((row) => ({
    ...row,
    name: resolveLocalizedText(row.name, lang),
  }));
  return { categories, posts };
}

export async function getBlogPostBySlug(
  slug: string,
  locale: string,
): Promise<BlogPost | null> {
  const [post] = await readBlogRows<BlogPost>(
    "blog_posts",
    {
      ...postFields(locale, DETAIL_FIELDS),
      slug: `eq.${slug}`,
    },
    1,
  );
  return post ?? null;
}

export async function getBlogCategoryBySlug(slug: string, locale: string) {
  const [category] = await listBlogCategories(slug);
  if (!category) return null;
  const lang = localeToLang(locale);
  return {
    ...category,
    imageKey: category.imageKey ?? undefined,
    name: resolveLocalizedText(category.name, lang),
    description: resolveLocalizedText(category.description, lang),
    seoTitle: resolveLocalizedText(category.seoTitle, lang),
    seoDescription: resolveLocalizedText(category.seoDescription, lang),
  };
}

export function getBlogPostsByCategory(categoryId: string, locale: string) {
  return storefrontList("getBlogPostsByCategory error:", () =>
    listPublishedBlogPosts(locale, { category: categoryId }),
  );
}

export function listHomeBlogPosts(locale: string, limit: number) {
  return storefrontList("listHomeBlogPosts error:", () =>
    listJournalBlogPosts(locale, { limit }),
  );
}

function pickFooterLinks(
  posts: Array<{ slug: string; title: string }>,
  slugs: readonly string[],
): FooterPostLink[] {
  const bySlug = new Map(posts.map((post) => [post.slug, post.title]));
  return slugs.flatMap((slug) => {
    const title = bySlug.get(slug);
    return title ? [{ slug, title }] : [];
  });
}

export async function getFooterOfficialLinks(
  locale: string,
): Promise<FooterPostLink[]> {
  const categoryId = await officialCategoryId();
  if (!categoryId) return [];
  const posts = await listPublishedBlogPosts(locale, { category: categoryId });
  return pickFooterLinks(posts, FOOTER_OFFICIAL_SLUGS);
}
