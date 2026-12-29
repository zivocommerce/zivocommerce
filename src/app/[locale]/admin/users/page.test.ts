// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import UserList from "./page";
import { changeGen3DirectoryUser } from "@/lib/admin/gen3UserDirectory";

vi.mock("@mui/material", async () => {
  const { createRequire } = await import("node:module");
  return createRequire(import.meta.url)("@mui/material");
});
vi.mock("@mui/icons-material", () => ({
  Block: () => null,
  Group: () => null,
  Delete: () => null,
}));
vi.mock("@/components/admin/AdminPage", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/admin/AdminPageHeader", () => ({ default: () => null }));
vi.mock("./components/UserReferralDrawer", () => ({ default: () => null }));
vi.mock("next/navigation", () => ({ useParams: () => ({ locale: "en" }) }));
vi.mock("next-intl", () => {
  const t = (key: string) => key;
  return { useLocale: () => "en", useTranslations: () => t };
});
vi.mock("@/lib/admin/gen3UserDirectory", () => ({
  listGen3DirectoryUsers: async () => ({
    total: 4,
    items: [
      {
        email: "test@example.com",
        profileOwner: "member",
        userGroup: "Users",
        referralCode: "AABB1234",
        referredUsers: [],
        createdAt: "2026-01-01",
        isEnabled: true,
        emailVerified: true,
      },
      ...[false, false, null].map((emailVerified, i) => ({
        profileOwner: "member" + i,
        email: "user" + i + "@example.test",
        userGroup: "Users",
        referredUsers: [],
        referralCode: "ABCDEF0" + i,
        createdAt: "2026-01-01",
        isEnabled: i !== 1,
        emailVerified,
      })),
    ],
  }),
  changeGen3DirectoryUser: vi.fn(),
}));

it("distinguishes unverified, disabled and unknown accounts from active ones", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(UserList)));
    const statuses = Array.from(
      host.querySelectorAll("tbody tr"),
      (row) => row.querySelectorAll("td")[5].textContent,
    );
    expect(statuses).toEqual([
      "users.statusNormal",
      "users.statusUnverified",
      "users.statusDisabled",
      "users.statusVerificationUnknown",
    ]);
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});

it("only changes roles after saving the explicit selection", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div");
  document.body.appendChild(host);
  const root = createRoot(host);
  try {
    await act(async () => root.render(createElement(UserList)));
    expect(host.textContent).toContain("AABB1234");
    await act(async () =>
      host
        .querySelector<HTMLButtonElement>(
          'button[aria-label="users.changeGroup"]',
        )!
        .click(),
    );
    const dialog = document.querySelector('[role="dialog"]')!;
    const save = Array.from(dialog.querySelectorAll("button")).find(
      (b) => b.textContent === "common.save",
    )!;
    expect(save.disabled).toBe(true);
    expect(
      Array.from(dialog.querySelectorAll("input"), (i) => i.value),
    ).toEqual(["Users", "Affiliates", "Admins"]);
    await act(async () =>
      dialog.querySelector<HTMLInputElement>('input[value="Admins"]')!.click(),
    );
    expect(dialog.textContent).toContain("users.groupChangeWarningPromote");
    expect(changeGen3DirectoryUser).not.toHaveBeenCalled();
    await act(async () => save.click());
    expect(changeGen3DirectoryUser).toHaveBeenCalledExactlyOnceWith(
      "member",
      "admin",
    );
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
