import { expect, it } from "vitest";
import { importSeverity } from "./formatAdminImportMessage";

it.each([
  [0, 3, 0, "error"],
  [0, 1, 2, "error"],
  [1, 1, 0, "warning"],
  [0, 0, 0, "info"],
  [0, 0, 1, "warning"],
  [2, 0, 1, "warning"],
  [2, 0, 0, "success"],
] as const)(
  "classifies %i writes, %i failures and %i warnings",
  (written, failed, warnings, expected) => {
    expect(importSeverity(written, failed, warnings)).toBe(expected);
  },
);
