/** Parse comma-separated tags from Admin input. */
export function parseTagsInput(value: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];

  for (const part of value.split(/[,，]/)) {
    const tag = part.trim();
    if (!tag) continue;
    const key = tag.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(tag);
  }

  return tags;
}

export function formatTagsForInput(tags?: (string | null)[] | null): string {
  return (tags ?? []).filter((tag): tag is string => Boolean(tag)).join(", ");
}
