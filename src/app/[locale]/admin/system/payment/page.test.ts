// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import zh from "@/i18n/locales/admin/zh.json";
import en from "@/i18n/locales/admin/en.json";
import PaymentSettingsPage from "./page";

const save = vi.hoisted(() => vi.fn());
vi.mock("@/lib/admin/gen3AdminConfig", () => ({
  getGen3AdminConfigEntry: async () => ({ data: null }),
  getGen3AdminConfig: async () => ({
    values: { "payment.paypal.mode": "live" },
    secrets: {
      "payment.paypal.live.client_id": true,
      "payment.stripe.test.publishable_key": true,
    },
  }),
  saveGen3ConfigEntries: save,
}));
vi.mock("@/lib/admin/upsertSystemConfig", () => ({ upsertSystemConfig: save }));
vi.mock("@/lib/admin/revalidateStorefront", () => ({
  revalidateStorefront: vi.fn(),
}));
vi.mock("@/utils/navigationProgress", () => ({
  startNavigationProgress: vi.fn(),
  completeNavigationProgress: vi.fn(),
}));
vi.mock("@/components/SiteSettingsProvider", () => ({
  useSiteSettings: () => ({ url: "https://example.org" }),
}));
vi.mock("@/components/admin/AdminPageHeader", () => ({ default: () => null }));
vi.mock("@/components/admin/AdminPage", () => ({
  default: ({ children }: { children: unknown }) => children,
}));
vi.mock("@/components/admin/AdminSuccessDialog", () => ({
  default: () => null,
}));

it.each([
  ["zh", zh],
  ["en", en],
] as const)(
  "lists missing keys before saving any payment settings in %s",
  async (locale, admin) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const div = document.createElement("div");
    document.body.append(div);
    const root = createRoot(div);
    try {
      const props = {
        locale,
        messages: { admin },
        timeZone: "UTC",
        children: createElement(PaymentSettingsPage),
      };
      await act(async () =>
        root.render(createElement(NextIntlClientProvider, props)),
      );
      const switches = div.querySelectorAll<HTMLInputElement>(
        'input[type="checkbox"]',
      );
      expect(switches).toHaveLength(3);
      await act(async () => switches.forEach((field) => field.click()));
      const button = Array.from(div.querySelectorAll("button")).find(
        (el) => el.textContent === admin.system.paymentSettings.saveAll,
      )!;
      await act(async () => button.click());
      const dialog = document.querySelector('[role="alertdialog"]');
      expect(dialog?.textContent).toContain("PAYPAL_LIVE_CLIENT_SECRET");
      expect(dialog?.textContent).toContain("STRIPE_TEST_SECRET_KEY");
      expect(dialog?.textContent).not.toContain("PAYPAL_LIVE_CLIENT_ID");
      expect(dialog?.textContent).toContain("npm run setup:secrets");
      expect(save).not.toHaveBeenCalled();
      await act(async () => dialog!.querySelector("button")!.click());
      expect(document.querySelector('[role="alertdialog"]')).toBeNull();
    } finally {
      act(() => root.unmount());
      div.remove();
      vi.unstubAllGlobals();
    }
  },
);
vi.mock("@mui/material", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("@mui/material");
});
vi.mock("@mui/icons-material", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("@mui/icons-material");
});
