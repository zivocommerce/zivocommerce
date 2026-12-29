import { describe, expect, it } from "vitest";
import { resolveAdminImportMessageSeverity } from "./formatAdminImportMessage";

const EN: Record<string, string> = {
  "common.success": "Success",
  "common.failed": "Failed",
  "system.import.completeKeyword": "import complete",
  "system.import.skipKeyword": "skipped",
  "system.import.noChangeKeyword": "no changes",
  "system.import.validation.selectFolder": "Please select",
  "system.import.validation.noDataJson": "data.json not found",
  "system.import.validation.missingPackId":
    "official-pack.json is missing pack",
  "system.import.validation.invalidPackId": "official-pack.json pack is not",
  "system.import.validation.wrongPack":
    "This folder is for {expected}, not {actual}.",
  "system.import.validation.wrongTheme":
    "This pack is for theme {expected}, not {actual}.",
};

function t(key: string, values?: Record<string, string | number>): string {
  let text = EN[key] ?? key;
  if (values) {
    for (const [name, value] of Object.entries(values)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

describe("resolveAdminImportMessageSeverity", () => {
  it("treats English batch product success as success despite lowercase wording", () => {
    expect(
      resolveAdminImportMessageSeverity(
        "Batch import success! 9 products imported",
        t,
      ),
    ).toBe("success");
  });

  it("treats imported successfully copy as success", () => {
    expect(
      resolveAdminImportMessageSeverity(
        "Site settings imported successfully.",
        t,
      ),
    ).toBe("success");
  });

  it("treats tag imports with skipped rows as success", () => {
    expect(
      resolveAdminImportMessageSeverity(
        "Tags import complete: Added 2, skipped 13",
        t,
      ),
    ).toBe("success");
  });

  it("treats product batch imports with skipped rows as success", () => {
    expect(
      resolveAdminImportMessageSeverity(
        "Batch import: 2 ok, 13 skipped (slug exists)",
        t,
      ),
    ).toBe("success");
  });

  it("keeps mixed success+failure as warning", () => {
    expect(
      resolveAdminImportMessageSeverity(
        "Partial import complete: 8 success, 1 failed (demo)",
        t,
      ),
    ).toBe("warning");
  });

  it("keeps product batch mixed skip+failure as warning", () => {
    expect(
      resolveAdminImportMessageSeverity(
        "Batch import: 2 ok, 1 skipped (slug exists), 1 failed (demo)",
        t,
      ),
    ).toBe("warning");
  });

  it("keeps a failed-only message as error", () => {
    expect(
      resolveAdminImportMessageSeverity(
        "Batch import failed: Product create failed",
        t,
      ),
    ).toBe("error");
  });
});
