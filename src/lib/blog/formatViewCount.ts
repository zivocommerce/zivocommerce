/** Show real view count only when strictly greater than this threshold. */
export const BLOG_VIEW_COUNT_DISPLAY_MIN = 5;

/** After this many days, hide low view counts instead of showing "newly published". */
export const BLOG_NEWLY_PUBLISHED_MAX_AGE_DAYS = 20;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export type BlogViewCountLabels = {
  views: string;
  newlyPublished: string;
};

export type BlogViewCountDisplayMode = "number" | "newlyPublished" | "hidden";

export function isBlogWithinNewlyPublishedWindow(
  publishedAt: string | null | undefined,
  nowMs: number = Date.now(),
): boolean {
  if (!publishedAt?.trim()) return true;

  const publishedMs = Date.parse(publishedAt);
  if (Number.isNaN(publishedMs)) return true;

  return nowMs - publishedMs <= BLOG_NEWLY_PUBLISHED_MAX_AGE_DAYS * MS_PER_DAY;
}

export function getBlogViewCountDisplayMode(
  viewCount: number | null | undefined,
  publishedAt?: string | null,
): BlogViewCountDisplayMode {
  if ((viewCount ?? 0) > BLOG_VIEW_COUNT_DISPLAY_MIN) return "number";
  if (isBlogWithinNewlyPublishedWindow(publishedAt)) return "newlyPublished";
  return "hidden";
}

/** True when the numeric view count should be shown. */
export function shouldShowBlogViewCountNumber(
  viewCount: number | null | undefined,
  publishedAt?: string | null,
): boolean {
  return getBlogViewCountDisplayMode(viewCount, publishedAt) === "number";
}

export function formatBlogViewCountDisplay(
  viewCount: number | null | undefined,
  labels: BlogViewCountLabels,
  publishedAt?: string | null,
): string | null {
  const mode = getBlogViewCountDisplayMode(viewCount, publishedAt);
  if (mode === "hidden") return null;
  if (mode === "newlyPublished") return labels.newlyPublished;
  return `${viewCount ?? 0} ${labels.views}`;
}
