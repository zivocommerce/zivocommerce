import type { ImportResult } from "@/utils/testImportDedup";

type ImportTranslate = (
  key: string,
  values?: Record<string, string | number>,
) => string;

export function formatAdminImportMessage(
  t: ImportTranslate,
  entityKey: string,
  { imported, skipped, updated = 0 }: ImportResult,
): string {
  const parts: string[] = [];
  if (imported > 0) {
    parts.push(t("system.import.addedCount", { count: imported }));
  }
  if (updated > 0) {
    parts.push(t("system.import.updatedCount", { count: updated }));
  }
  if (skipped > 0) {
    parts.push(t("system.import.skippedCount", { count: skipped }));
  }
  if (parts.length === 0) {
    return t("system.import.completeNoChange", {
      entity: t(
        `system.import.entities.${entityKey}` as "system.import.entities.tags",
      ),
    });
  }
  return t("system.import.completeWithParts", {
    entity: t(
      `system.import.entities.${entityKey}` as "system.import.entities.tags",
    ),
    parts: parts.join(t("system.import.partsSeparator")),
  });
}

export type ImportMessageSeverity = "success" | "warning" | "error" | "info";

function includesIgnoreCase(haystack: string, needle: string): boolean {
  if (!needle) return false;
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

function messageMatchesTemplate(
  message: string,
  templateWithSentinel: string,
  sentinel: string,
): boolean {
  const parts = templateWithSentinel.split(sentinel).filter(Boolean);
  let from = 0;
  for (const part of parts) {
    const idx = message.indexOf(part, from);
    if (idx === -1) return false;
    from = idx + part.length;
  }
  return parts.length > 0;
}

export function resolveAdminImportMessageSeverity(
  message: string,
  t: ImportTranslate,
): ImportMessageSeverity {
  const validationMarkers = [
    t("system.import.validation.selectFolder"),
    t("system.import.validation.noDataJson"),
    t("system.import.validation.missingPackId"),
    t("system.import.validation.invalidPackId"),
  ];
  if (validationMarkers.some((marker) => includesIgnoreCase(message, marker))) {
    return "warning";
  }

  const sentinel = "§§";
  if (
    messageMatchesTemplate(
      message,
      t("system.import.validation.wrongPack", {
        expected: sentinel,
        actual: sentinel,
      }),
      sentinel,
    ) ||
    messageMatchesTemplate(
      message,
      t("system.import.validation.wrongTheme", {
        expected: sentinel,
        actual: sentinel,
      }),
      sentinel,
    )
  ) {
    return "warning";
  }

  const hasFailure = includesIgnoreCase(message, t("common.failed"));
  const hasOk =
    includesIgnoreCase(message, t("common.success")) ||
    includesIgnoreCase(message, t("system.import.completeKeyword")) ||
    includesIgnoreCase(message, t("system.import.noChangeKeyword")) ||
    includesIgnoreCase(message, t("system.import.skipKeyword"));

  if (hasFailure && hasOk) return "warning";
  if (hasFailure) return "error";
  if (hasOk) return "success";
  return "info";
}
