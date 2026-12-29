// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { it, expect, vi } from "vitest";
import ReferralManagement from "./ReferralManagement";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
vi.mock("@mui/material", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("@mui/material");
});
vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => key,
}));
vi.mock("./ReferralShare", () => ({ default: () => null }));
vi.mock("@/lib/config/fetchPublicConfig", () => ({
  fetchPublicConfig: vi.fn(),
}));
vi.mock("@/lib/referrals/gen3Referrals", () => ({
  loadMyReferralAccount: async () => ({
    code: "abc12345",
    currency: "USD",
    available: 100,
    pending: 20,
    lifetime: 120,
    transactions: [],
    payouts: [],
  }),
  requestReferralPayout: vi.fn(),
}));
it.each([true, false])(
  "renders themed referral controls with payouts enabled = %s",
  async (enabled) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.mocked(fetchPublicConfig).mockResolvedValue({
      referral_payout_enabled: String(enabled),
      referral_payout_min_amount: "15",
    });
    const host = document.createElement("div");
    const root = createRoot(host);
    try {
      await act(async () => root.render(createElement(ReferralManagement)));
      expect(
        host.querySelector(".zivo-inviteflow-anchor-wording")?.textContent,
      ).toContain("?ref=abc12345");
      expect(
        host.querySelectorAll(".zivo-inviteflow-metric-tile"),
      ).toHaveLength(3);
      expect(host.querySelectorAll(".zivo-inviteflow-vacant")).toHaveLength(2);
      if (enabled) {
        expect(
          host.querySelectorAll(
            ".zivo-inviteflow-disburse-sheetform label input",
          ),
        ).toHaveLength(2);
        expect(
          host.querySelector('input[type="number"]')?.getAttribute("min"),
        ).toBe("15");
      } else {
        expect(host.querySelector("form")).toBeNull();
        expect(host.textContent).toContain("persona.cashoutClosedoff");
      }
    } finally {
      await act(async () => root.unmount());
      vi.unstubAllGlobals();
    }
  },
);
