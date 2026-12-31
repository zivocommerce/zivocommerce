// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import zh from "@/i18n/locales/admin/zh.json";
import type { ReportImport } from "@/lib/admin/formatAdminImportMessage";
import ImportOfficialData from "./page";

vi.mock("@mui/material", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("@mui/material");
});
vi.mock("@mui/icons-material", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("@mui/icons-material");
});
vi.mock("@/components/admin/AdminPageHeader", () => ({ default: () => null }));
vi.mock("@/components/admin/AdminPage", () => ({
  default: ({ children }: { children: unknown }) => children,
}));
let report: ReportImport;
vi.mock("../components/SingleImportTab", () => ({
  default: ({ onMessage }: { onMessage: ReportImport }) => {
    report = onMessage;
    return null;
  },
}));
it.each(["error", "warning", "info", "success"] as const)(
  "uses explicit %s severity even when the message contains success",
  async (severity) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const div = document.createElement("div");
    document.body.append(div);
    const root = createRoot(div);
    try {
      const props = {
        locale: "zh",
        messages: { admin: zh },
        timeZone: "UTC",
        children: createElement(ImportOfficialData),
      };
      await act(async () =>
        root.render(createElement(NextIntlClientProvider, props)),
      );
      await act(async () => report("导入没有成功: Failed to fetch", severity));
      const dialog = document.querySelector(
        '[role="alertdialog"], [role="dialog"]',
      )!;
      expect(dialog.textContent).toContain(
        zh.system.import.resultDialog[`${severity}Title` as const],
      );
      expect(Boolean(dialog.querySelector(".MuiAlert-colorSuccess"))).toBe(
        severity === "success",
      );
    } finally {
      act(() => root.unmount());
      div.remove();
      vi.unstubAllGlobals();
    }
  },
);
