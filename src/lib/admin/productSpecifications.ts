/**
 * Persist general specs as `{ lang: { key: value } }`, the same shape import writes.
 * The admin form keeps each locale as a JSON string; saving that string again makes
 * the storefront treat the field as empty.
 */
export function serializeProductSpecifications(
  specifications: Record<string, unknown>,
): string | null {
  const specData: Record<string, Record<string, string>> = {};

  for (const [lang, raw] of Object.entries(specifications)) {
    if (raw == null || raw === "") continue;

    let parsed: unknown = raw;
    if (typeof raw === "string") {
      if (!raw.trim()) continue;
      parsed = JSON.parse(raw);
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      throw new Error("Invalid specifications");
    }

    const rows: Record<string, string> = {};
    for (const [key, value] of Object.entries(
      parsed as Record<string, unknown>,
    )) {
      if (key.startsWith("__empty_")) continue;
      if (value == null || typeof value === "object") continue;
      rows[key] = String(value);
    }
    if (Object.keys(rows).length > 0) specData[lang] = rows;
  }

  return Object.keys(specData).length > 0 ? JSON.stringify(specData) : null;
}
