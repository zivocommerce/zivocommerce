import type { ProductDisplay } from "@/utils/productHelper";
import { localeToLang } from "@/i18n/locales";
import { searchGen3Products } from "@/lib/data/searchProducts";
import {
  listPublishedBlogPosts,
  type BlogPostSummary,
} from "@/lib/data/content";
import { matchesSearchQuery, normalizeSearchText } from "@/lib/kit/searchText";
import { storefrontList } from "@/lib/data/storefrontRead";

export { matchesSearchQuery, normalizeSearchText };

export type SearchBlogPost = Pick<
  BlogPostSummary,
  "title" | "slug" | "excerpt" | "coverImageKey" | "publishedAt" | "viewCount"
>;

export type SearchResults = {
  products: ProductDisplay[];
  posts: SearchBlogPost[];
};

export async function searchSite(
  query: string,
  locale: string,
): Promise<SearchResults> {
  const normalized = normalizeSearchText(query);
  if (!normalized) return { products: [], posts: [] };

  const [products, posts] = await Promise.all([
    searchGen3Products(normalized, localeToLang(locale)),
    storefrontList("searchSite blog error:", () =>
      listPublishedBlogPosts(locale),
    ),
  ]);

  return {
    products,
    posts: posts.filter((post) =>
      matchesSearchQuery(`${post.title} ${post.excerpt ?? ""}`, normalized),
    ),
  };
}
