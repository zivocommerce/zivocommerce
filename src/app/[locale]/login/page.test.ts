// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, vi, it } from "vitest";
import LoginPage from "./page";
const mail = vi.hoisted(() => vi.fn());
vi.mock("next-intl", () => ({
  useLocale: () => "cn",
  useTranslations: () => (key: string) => key,
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(location.search),
}));
vi.mock("@/components/common/PageHero", () => ({ default: () => null }));
vi.mock("@/components/user/skeleton/LoginFormSkeleton", () => ({
  default: () => null,
}));
vi.mock("@/hooks/useGen3AuthStatus", () => ({
  useGen3AuthStatus: () => "unauthenticated",
}));
vi.mock("@/lib/auth/gen3BrowserClient", () => ({
  getGen3BrowserClient: () => ({ auth: {} }),
}));
vi.mock("@/services/cartService", () => ({}));
vi.mock("@/utils/requireAuth", () => ({}));
vi.mock("@/lib/auth/requestAuthMail", () => ({ requestAuthMail: mail }));
vi.mock("@/components/auth/AuthNoticeDialog", () => ({
  default: (props: {
    open: boolean;
    title: string;
    confirmLabel: string;
    onConfirm: () => void;
    children?: React.ReactNode;
  }) =>
    props.open
      ? createElement(
          "aside",
          {},
          props.title,
          props.children,
          createElement(
            "button",
            { onClick: props.onConfirm },
            props.confirmLabel,
          ),
        )
      : null,
}));

it("keeps the completed registration in place and resends without submitting passwords", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  history.replaceState(null, "", "/cn/login?mode=signUp");
  const container = document.createElement("div");
  const root = createRoot(container);
  try {
    act(() => root.render(createElement(LoginPage)));
    const form = container.querySelector("form")!;
    const input = (name: string) =>
      form.querySelector<HTMLInputElement>('[name="' + name + '"]')!;
    input("email").value = "shopper@example.com";
    input("password").value = input("confirm").value = "Example123!";
    mail.mockResolvedValue({ ok: true });
    await act(async () => {
      form.dispatchEvent(
        new Event("submit", { bubbles: true, cancelable: true }),
      );
    });
    expect(container.querySelectorAll("aside button")).toHaveLength(1);
    act(() =>
      container
        .querySelector("aside button")
        ?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
    );
    expect(input("email").value).toBe("shopper@example.com");
    expect(input("password").value).toBe("Example123!");
    expect(input("confirm").value).toBe("Example123!");
    const button = form.querySelector<HTMLButtonElement>(
      ".zivo-signin-sendoff",
    )!;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain("60 秒");
    act(() => {
      vi.advanceTimersByTime(60000);
    });
    await act(async () => button.click());
    expect(mail.mock.calls.map(([data]) => data.action)).toEqual([
      "signup",
      "resend",
    ]);
    expect(mail.mock.calls[1][0]).not.toHaveProperty("password");
  } finally {
    act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});

it.each(["/cn/login?mode=signUp", "/cn/login?token=test"])(
  "focuses the mismatched confirmation and clears feedback on edit at %s",
  async (path) => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    history.replaceState(null, "", path);
    const container = document.body.appendChild(document.createElement("div"));
    const root = createRoot(container);
    try {
      act(() => root.render(createElement(LoginPage)));
      const form = container.querySelector("form")!;
      const confirm = form.querySelector<HTMLInputElement>('[name="confirm"]')!;
      form.querySelector<HTMLInputElement>('[name="password"]')!.value =
        "Example123!";
      confirm.value = "Different123!";
      await act(async () => {
        form.dispatchEvent(
          new Event("submit", { bubbles: true, cancelable: true }),
        );
      });
      expect(document.activeElement).toBe(confirm);
      expect(confirm.getAttribute("aria-invalid")).toBe("true");
      const alert = confirm.parentElement!.querySelector('[role="alert"]')!;
      expect(alert.textContent).toBe("persona.secretDiffer");
      expect(alert.id).toBe(confirm.getAttribute("aria-describedby"));
      act(() => {
        confirm.value = "Example123!";
        confirm.dispatchEvent(new Event("input", { bubbles: true }));
      });
      expect(form.querySelector('[role="alert"]')).toBeNull();
    } finally {
      act(() => root.unmount());
      container.remove();
      vi.unstubAllGlobals();
    }
  },
);
