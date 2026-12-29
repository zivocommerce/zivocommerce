/** Stable todo category keys (stored in DB for presets). */
export const ADMIN_TODO_CATEGORY_PRESETS = [
  "ops",
  "products",
  "support",
  "tech",
  "content",
  "other",
] as const;

export type AdminTodoCategoryPreset =
  (typeof ADMIN_TODO_CATEGORY_PRESETS)[number];

export function isAdminTodoCategoryPreset(
  value: string,
): value is AdminTodoCategoryPreset {
  return (ADMIN_TODO_CATEGORY_PRESETS as readonly string[]).includes(value);
}

/** Normalize a stored category to a preset key when possible. */
export function normalizeAdminTodoCategoryKey(
  value: string | null | undefined,
): string {
  return value?.trim() ?? "";
}
