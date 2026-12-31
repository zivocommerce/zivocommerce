// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import ResetPasswordForm from "./ResetPasswordForm";
vi.mock("next-intl", () => ({
  useLocale: () => "cn",
  useTranslations: () => (key: string) => key,
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(location.search),
}));
vi.mock("@/components/common/PageHero", () => ({ default: () => null }));
vi.mock("@/lib/auth/gen3BrowserClient", () => ({
  getGen3BrowserClient: () => ({
    auth: { resetPassword: async () => ({ error: null }) },
  }),
}));
it.each([true, false])(
  "uses a primary link for the next step with token=%s",
  async (valid) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    const container = document.createElement("div");
    const root = createRoot(container);
    history.replaceState(
      null,
      "",
      valid ? "/cn/reset-password?token=test" : "/cn/reset-password",
    );
    try {
      act(() => root.render(createElement(ResetPasswordForm)));
      if (valid) {
        expect(container.querySelector(".zivo-signin-anchors a")).toBeTruthy();
        container
          .querySelectorAll("input")
          .forEach((field) => (field.value = "Example123"));
        await act(async () => {
          container
            .querySelector("form")!
            .dispatchEvent(
              new Event("submit", { bubbles: true, cancelable: true }),
            );
        });
        expect(container.querySelector('[role="status"]')).toBeTruthy();
      }
      expect(
        container.querySelector("a.zivo-signin-sendoff")?.getAttribute("href"),
      ).toBe(valid ? "/cn/login" : "/cn/login?mode=forgot");
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
    }
  },
);
