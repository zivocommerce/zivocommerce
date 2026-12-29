import { toDatetimeLocal, fromDatetimeLocal } from "@/lib/admin/datetimeLocal";
export type BlogPostStatus =
  | "draft"
  | "scheduled"
  | "published"
  | "unpublished";

/**
 * Fixed `publishedAt <=` bound for storefront reads that use the Data Cache:
 * the request body is the cache key, so it must not contain a live
 * timestamp. Results include scheduled posts; callers must drop them with
 * `isBlogPublishedAtReached`.
 */
export const BLOG_PUBLISHED_AT_CACHE_HORIZON = "9999-12-31T23:59:59.999Z";

export function isBlogPublishedAtReached(
  publishedAt: string | null | undefined,
  at: Date = new Date(),
): boolean {
  if (!publishedAt) return false;
  const time = new Date(publishedAt).getTime();
  return !Number.isNaN(time) && time <= at.getTime();
}

export function resolveBlogPostStatus(
  post: {
    isPublished?: boolean | null;
    publishedAt?: string | null;
  },
  at: Date = new Date(),
): BlogPostStatus {
  const publishedAt = post.publishedAt ? new Date(post.publishedAt) : null;

  if (!post.isPublished) {
    if (publishedAt && publishedAt <= at) return "unpublished";
    return "draft";
  }

  if (!publishedAt || Number.isNaN(publishedAt.getTime())) return "draft";
  if (publishedAt > at) return "scheduled";
  return "published";
}

export const BLOG_POST_STATUS_LABELS: Record<
  BlogPostStatus,
  {
    labelKey: "draft" | "scheduled" | "published" | "unpublished";
    color: "default" | "success" | "warning" | "error";
  }
> = {
  draft: { labelKey: "draft", color: "default" },
  scheduled: { labelKey: "scheduled", color: "warning" },
  published: { labelKey: "published", color: "success" },
  unpublished: { labelKey: "unpublished", color: "error" },
};

export {
  toDatetimeLocal as toDatetimeLocalValue,
  fromDatetimeLocal as fromDatetimeLocalValue,
};

export function resolveSavePublishState(input: {
  wantsPublish: boolean;
  publishAtLocal: string;
  existingPublishedAt?: string | null;
  isNew?: boolean;
}): { isPublished: boolean; publishedAt: string | null } {
  const { wantsPublish, publishAtLocal, existingPublishedAt, isNew } = input;

  if (!wantsPublish) {
    if (isNew) return { isPublished: false, publishedAt: null };
    return { isPublished: false, publishedAt: existingPublishedAt ?? null };
  }

  const parsed = fromDatetimeLocal(publishAtLocal);
  return {
    isPublished: true,
    publishedAt: parsed ?? new Date().toISOString(),
  };
}
