export const RELATED_PRODUCT_LIMIT = 4;
export const RELATED_PRODUCT_MIN = 2;

export type RelatedSource = "category" | "brand" | "tag";

export type RelatedCandidate = {
  slug: string;
  sortOrder?: number | null;
  source: RelatedSource;
};

const SOURCE_SCORE: Record<RelatedSource, number> = {
  category: 20,
  brand: 10,
  tag: 5,
};

export function isScaleCatalogSlug(slug: string): boolean {
  return slug.startsWith("scale-");
}

function scoreCandidate(candidate: RelatedCandidate): number {
  return (
    (isScaleCatalogSlug(candidate.slug) ? 0 : 100) +
    SOURCE_SCORE[candidate.source]
  );
}

/** Rank category → brand → tag matches, prefer real catalog over scale-* SKUs. */
export function pickRelatedProductSlugs(
  candidates: RelatedCandidate[],
  excludeSlug: string,
  limit = RELATED_PRODUCT_LIMIT,
): string[] {
  const best = new Map<string, { score: number; sortOrder: number }>();

  for (const candidate of candidates) {
    const slug = candidate.slug?.trim();
    if (!slug || slug === excludeSlug) continue;
    const score = scoreCandidate(candidate);
    const sortOrder = candidate.sortOrder ?? 0;
    const previous = best.get(slug);
    if (
      !previous ||
      score > previous.score ||
      (score === previous.score && sortOrder > previous.sortOrder)
    ) {
      best.set(slug, { score, sortOrder });
    }
  }

  return [...best.entries()]
    .sort(
      (left, right) =>
        right[1].score - left[1].score ||
        right[1].sortOrder - left[1].sortOrder ||
        left[0].localeCompare(right[0]),
    )
    .slice(0, limit)
    .map(([slug]) => slug);
}
