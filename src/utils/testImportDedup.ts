import { parseLocalizedJson } from "@/i18n/locales";

export type ImportResult = {
  imported: number;
  skipped: number;
  updated?: number;
};

export function formatImportMessage(
  label: string,
  { imported, skipped, updated = 0 }: ImportResult,
): string {
  const parts: string[] = [];
  if (imported > 0) parts.push(`${imported} added`);
  if (updated > 0) parts.push(`${updated} updated`);
  if (skipped > 0) parts.push(`${skipped} skipped`);
  if (parts.length === 0) {
    return `${label} import complete: no changes`;
  }
  return `${label} import complete: ${parts.join(", ")}`;
}

export function parseJsonName(
  name: unknown,
): Record<string, string> | undefined {
  return parseLocalizedJson(name) ?? undefined;
}

/** BrandCategory has no slug; use the English name as the dedup key */
export function getBrandCategoryKey(name?: Record<string, string>): string {
  if (!name) return "";
  return name.en ?? Object.values(name)[0] ?? "";
}

export function buildSlugSet(items: { slug?: string | null }[]): Set<string> {
  return new Set(
    items
      .map((item) => item.slug)
      .filter((slug): slug is string => Boolean(slug)),
  );
}

export function buildBlogPostKey(slug: string, language: string): string {
  return `${slug}:${language}`;
}

export function buildBlogPostKeySet(
  items: { slug?: string | null; language?: string | null }[],
): Set<string> {
  return new Set(
    items
      .filter((item) => item.slug && item.language)
      .map((item) => buildBlogPostKey(item.slug!, item.language!)),
  );
}
