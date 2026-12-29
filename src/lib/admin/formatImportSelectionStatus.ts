type ImportTranslate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

/** Status line after picking a folder: count content units, not files. */
export function formatImportSelectionStatus(
  t: ImportTranslate,
  entityKey: string,
  count: number | null,
): string {
  if (count == null) {
    return t("system.import.countingSelection");
  }
  return t("system.import.itemsSelected", {
    count,
    entity: t(
      `system.import.entities.${entityKey}` as "system.import.entities.tags",
    ),
  });
}
