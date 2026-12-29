"use client";

import { useEffect, useState } from "react";
import { VISITOR_FLUSH_DEBOUNCE_MS } from "@/config/visitorTracking";
import {
  formatBlogViewCountDisplay,
  getBlogViewCountDisplayMode,
  type BlogViewCountLabels,
} from "@/lib/blog/formatViewCount";

type BlogPostViewCountProps = {
  slug: string;
  locale: string;
  initialCount: number;
  publishedAt?: string | null;
  labels: BlogViewCountLabels;
  className?: string;
};

export default function BlogPostViewCount({
  slug,
  locale,
  initialCount,
  publishedAt,
  labels,
  className,
}: BlogPostViewCountProps) {
  const [count, setCount] = useState(initialCount);

  useEffect(() => {
    setCount(initialCount);
  }, [initialCount]);

  useEffect(() => {
    let cancelled = false;

    const refresh = async () => {
      try {
        const params = new URLSearchParams({ slug, locale });
        const response = await fetch(`/api/blog/view-count?${params}`, {
          cache: "no-store",
        });
        if (!response.ok || cancelled) return;

        const data = (await response.json()) as { viewCount?: number };
        if (typeof data.viewCount === "number" && !cancelled) {
          setCount(data.viewCount);
        }
      } catch {
        // ignore refresh errors
      }
    };

    const delay = VISITOR_FLUSH_DEBOUNCE_MS + 1500;
    const timer = window.setTimeout(() => {
      void refresh();
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [slug, locale]);

  const mode = getBlogViewCountDisplayMode(count, publishedAt);
  if (mode === "hidden") return null;

  const text = formatBlogViewCountDisplay(count, labels, publishedAt);
  if (!text) return null;

  const classNames = [
    className,
    mode === "newlyPublished" && "zivo-notes-lookat-tally--fresh",
  ]
    .filter(Boolean)
    .join(" ");

  return <span className={classNames}>{text}</span>;
}
