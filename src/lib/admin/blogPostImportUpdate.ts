type CurrentBlogPost = {
  excerpt: string | null;
  coverImageKey: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  tags: string[];
};

type PackBlogPost = {
  excerpt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  isPublished?: boolean;
  publishedAt?: string | null;
  tags?: string[];
};

/** Keep store-only blog fields when an update pack leaves them out. */
export function resolveBlogPostImportFields(params: {
  alreadyExists: boolean;
  post: PackBlogPost;
  current: CurrentBlogPost | null;
  coverImageKey?: string;
  now?: string;
}) {
  const current = params.alreadyExists ? params.current : null;
  const isPublished = params.post.isPublished ?? current?.isPublished ?? true;
  return {
    excerpt: params.post.excerpt ?? current?.excerpt ?? null,
    tags: params.post.tags ?? current?.tags ?? [],
    isPublished,
    publishedAt:
      params.post.publishedAt ||
      current?.publishedAt ||
      (isPublished ? (params.now ?? new Date().toISOString()) : null),
    seoTitle: params.post.seoTitle ?? current?.seoTitle ?? null,
    seoDescription:
      params.post.seoDescription ?? current?.seoDescription ?? null,
    coverImageKey: params.coverImageKey ?? current?.coverImageKey ?? null,
  };
}
