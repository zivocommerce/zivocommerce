import {
  formatBlogViewCountDisplay,
  getBlogViewCountDisplayMode,
  type BlogViewCountLabels,
} from "@/lib/blog/formatViewCount";

type BlogViewCountLabelProps = {
  viewCount?: number | null;
  publishedAt?: string | null;
  labels: BlogViewCountLabels;
  className?: string;
};

export default function BlogViewCountLabel({
  viewCount,
  publishedAt,
  labels,
  className,
}: BlogViewCountLabelProps) {
  const mode = getBlogViewCountDisplayMode(viewCount, publishedAt);
  if (mode === "hidden") return null;

  const text = formatBlogViewCountDisplay(viewCount, labels, publishedAt);
  if (!text) return null;

  const classNames = [
    className,
    mode === "newlyPublished" && "zivo-notes-lookat-tally--fresh",
  ]
    .filter(Boolean)
    .join(" ");

  return <span className={classNames}>{text}</span>;
}
