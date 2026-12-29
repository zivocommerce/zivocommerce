import { StoreTime } from "@/components/StoreTime";
import { Link } from "@/i18n/routing";
import NextImage from "next/image";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import BlogViewCountLabel from "@/components/user/BlogViewCountLabel";
import type { BlogViewCountLabels } from "@/lib/blog/formatViewCount";
import BlogSkeleton from "./skeleton/BlogSkeleton";

interface BlogGridProps {
  posts: Array<{
    title: string;
    slug: string;
    excerpt?: string | null;
    coverImageKey?: string | null;
    updatedAt?: string | null;
    publishedAt?: string | null;
    viewCount?: number | null;
  }>;
  emptyMessage?: string;
  viewCountLabels: BlogViewCountLabels;
  readMoreLabel?: string;
  isLoading?: boolean;
}

export default function BlogGrid({
  posts,
  emptyMessage = "No posts available",
  viewCountLabels,
  readMoreLabel = "Learn More",
  isLoading = false,
}: BlogGridProps) {
  if (isLoading) {
    return <BlogSkeleton count={6} />;
  }
  if (posts.length === 0) {
    return <div className="zivo-notes-mesh-vacant">{emptyMessage}</div>;
  }

  return (
    <div className="zivo-notes-mesh">
      {posts.map((post) => (
        <Link
          key={post.slug}
          href={`/post/${post.slug}`}
          className="zivo-notes-mesh-entryitem zivo-pile-tile"
        >
          <div className="zivo-notes-mesh-photo zivo-pile-tile__photo">
            {post.coverImageKey ? (
              <NextImage
                src={getCachedCdnImageUrl(post.coverImageKey, post.title, {
                  updatedAt: post.updatedAt ?? post.publishedAt,
                })}
                alt={post.title}
                fill
                sizes="(max-width: 768px) 100vw, 33vw"
                className="zivo-notes-mesh-photo-photo"
              />
            ) : null}
          </div>
          <div className="zivo-notes-mesh-matter zivo-pile-tile__core">
            <h3 className="zivo-notes-mesh-headingtext">{post.title}</h3>
            {post.excerpt ? (
              <p className="zivo-notes-mesh-snippet">{post.excerpt}</p>
            ) : null}
            <div className="zivo-notes-mesh-asideinfo">
              {post.publishedAt ? (
                <span className="zivo-notes-mesh-daystamp">
                  <StoreTime value={post.publishedAt} dateOnly />
                </span>
              ) : null}
              {post.viewCount !== undefined ? (
                <BlogViewCountLabel
                  viewCount={post.viewCount}
                  publishedAt={post.publishedAt}
                  labels={viewCountLabels}
                  className="zivo-notes-mesh-looks"
                />
              ) : null}
            </div>
            <span className="zivo-notes-mesh-nudge">{readMoreLabel}</span>
          </div>
        </Link>
      ))}
    </div>
  );
}
