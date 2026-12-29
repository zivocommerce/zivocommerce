// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import UserReferralDrawer from "./UserReferralDrawer";

// Use MUI's CommonJS build so Node can resolve react-transition-group.
vi.mock("@mui/material", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("@mui/material");
});
vi.mock("@mui/icons-material", async () => {
  const { createRequire } = await import("node:module");
  const load = createRequire(import.meta.url);
  return {
    Close: load("@mui/icons-material/Close").default,
    ContentCopy: load("@mui/icons-material/ContentCopy").default,
  };
});

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next-intl", () => ({
  useLocale: () => "zh",
  useTranslations: () => (key: string) => key,
}));

it("renders copyable referral details outside paragraph containers", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = createRoot(document.createElement("div"));
  const user = {
    profileOwner: "user-123",
    email: "user@example.com",
    userName: null,
    createdAt: "2026-01-01T00:00:00Z",
    isEnabled: true,
    emailVerified: true,
    userGroup: "Users" as const,
    referralCode: "ABCD1234",
    isSelf: false,
    referredBy: "parent@example.com",
    referrerCode: "ABCD4321",
    referredUsers: [
      {
        profileOwner: "child",
        email: "child@example.com",
        createdAt: "2026-02-01T00:00:00Z",
      },
    ],
  };
  try {
    await act(async () => {
      root.render(
        createElement(UserReferralDrawer, {
          open: true,
          user,
          locale: "en",
          referrerLabel: user.referredBy,
          referrerCode: user.referrerCode,
          referredUsers: user.referredUsers,
          onClose: vi.fn(),
          onCopy: vi.fn(),
        }),
      );
    });
    expect(document.body.textContent).toContain(user.profileOwner);
    expect(document.body.textContent).toContain(user.referralCode);
    expect(document.body.textContent).toContain(user.referredBy);
    expect(document.body.textContent).toContain(user.referredUsers[0].email);
    expect(document.querySelector("p p, p div")).toBeNull();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
