import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { parseBlogDimensionValue } from "@/lib/admin/analyticsPathLabels";
import { fetchPromotionDailyStats } from "@/lib/admin/fetchAnalytics";
import { getInstalledLanguageCodes } from "@/i18n/localeRegistry";

const BLOG_LANGUAGES = getInstalledLanguageCodes();

export type SyncBlogViewCountsResult = {
  slugs: number;
  updatedPosts: number;
  skippedPosts: number;
};

/** Sum BLOG locale:post:* daily stats and sync blog post view counts. */
export async function syncBlogViewCountsFromStats(): Promise<SyncBlogViewCountsResult> {
  const totals = new Map<string, number>();
  for (const stat of await fetchPromotionDailyStats()) {
    if (stat.dimension !== "BLOG") continue;
    const parsed = parseBlogDimensionValue(stat.dimensionValue);
    if (parsed?.kind !== "post" || !parsed.slug) continue;
    const views = stat.blogViews ?? 0;
    if (views <= 0) continue;
    totals.set(parsed.slug, (totals.get(parsed.slug) ?? 0) + views);
  }

  let updatedPosts = 0;
  let skippedPosts = 0;
  const posts = getGen3BrowserClient().from("blog_posts");
  for (const [slug, statTotal] of totals) {
    for (const language of BLOG_LANGUAGES) {
      const existing = await posts
        .select("view_count")
        .eq("slug", slug)
        .eq("language", language)
        .maybeSingle();
      if (existing.error || !existing.data) {
        skippedPosts += 1;
        continue;
      }
      const current = Number(existing.data.view_count ?? 0);
      const updated = await posts
        .update({ view_count: Math.max(current, statTotal) })
        .eq("slug", slug)
        .eq("language", language);
      if (updated.error) skippedPosts += 1;
      else updatedPosts += 1;
    }
  }

  return { slugs: totals.size, updatedPosts, skippedPosts };
}
