export type CategoryParentRef = {
  slug: string;
  parentSlug?: string | null;
};

/** Root slug plus every nested child, depth-first. */
export function collectDescendantCategorySlugs(
  categories: CategoryParentRef[],
  rootSlug: string,
): string[] {
  const byParent = new Map<string, string[]>();
  for (const category of categories) {
    const slug = category.slug?.trim();
    if (!slug) continue;
    const parent = category.parentSlug?.trim() || "";
    const siblings = byParent.get(parent) ?? [];
    siblings.push(slug);
    byParent.set(parent, siblings);
  }

  const out: string[] = [];
  const seen = new Set<string>();
  const walk = (slug: string) => {
    if (seen.has(slug)) return;
    seen.add(slug);
    out.push(slug);
    for (const child of byParent.get(slug) ?? []) {
      walk(child);
    }
  };
  walk(rootSlug);
  return out;
}

export function childCategoriesOf<T extends CategoryParentRef>(
  categories: T[],
  parentSlug: string,
): T[] {
  return categories.filter(
    (category) => category.parentSlug?.trim() === parentSlug,
  );
}
