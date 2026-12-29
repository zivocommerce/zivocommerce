/** Keep the non-empty string values of a stored localized HTML map. */
export function localizedHtmlStrings(
  map: Record<string, unknown> | null | undefined,
): Record<string, string> {
  if (!map || typeof map !== "object") return {};
  const out: Record<string, string> = {};
  for (const [lang, value] of Object.entries(map)) {
    if (typeof value === "string" && value.trim()) out[lang] = value;
  }
  return out;
}
