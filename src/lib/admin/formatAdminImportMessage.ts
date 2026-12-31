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

export type ReportImport = (
  message: string,
  severity: ImportMessageSeverity,
) => void;

export function importSeverity(
  written: number,
  failed = 0,
  warnings = 0,
): ImportMessageSeverity {
  if (failed > 0) return written > 0 ? "warning" : "error";
  if (warnings > 0) return "warning";
  return written > 0 ? "success" : "info";
}
