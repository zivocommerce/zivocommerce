/** Raw SystemConfig row, or null when the key has never been stored. */
export function storedConfigValue(
  data: { value?: string | null } | null | undefined,
): string | null {
  if (!data) return null;
  return data.value ?? "";
}

/**
 * Page-wide saves should not create a row for a setting that is still at its
 * implicit default, and should not rewrite a row whose value did not change.
 * Description text follows the admin language, so it is not a reason to write.
 */
export function shouldWriteSystemConfig(
  loaded: string | null,
  next: string,
  implicitDefault?: string,
): boolean {
  if (loaded === null) {
    if (implicitDefault !== undefined && next === implicitDefault) return false;
    return true;
  }
  return loaded !== next;
}
