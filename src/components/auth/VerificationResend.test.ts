// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import VerificationResend from "./VerificationResend";

const resend = vi.hoisted(() => vi.fn());
vi.mock("next-intl", () => ({ useLocale: () => "cn" }));
vi.mock("@/lib/auth/requestAuthMail", () => ({ requestAuthMail: resend }));

it("waits for manual resend and respects a longer server cooldown", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  const props = {
    email: "test@example.com",
    callbackURL: "https://example.com/login?signupRef=12345678",
  };
  try {
    act(() => root.render(createElement(VerificationResend, props)));
    const button = container.querySelector("button")!;
    expect(button.disabled).toBe(true);
    expect(button.textContent).toContain("60 秒");
    act(() => {
      vi.advanceTimersByTime(60000);
    });
    expect(button.disabled).toBe(false);
    expect(resend).not.toHaveBeenCalled();
    resend.mockResolvedValueOnce({ error: { status: 429, retryAfter: 90 } });
    await act(async () => button.click());
    expect(resend).toHaveBeenCalledWith({
      ...props,
      locale: "cn",
      action: "resend",
    });
    expect(button.textContent).toContain("90 秒");
    act(() => {
      vi.advanceTimersByTime(90000);
    });
    resend.mockResolvedValueOnce({ error: null });
    await act(async () => button.click());
    expect(button.textContent).toContain("60 秒");
    expect(button.disabled).toBe(true);
  } finally {
    act(() => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
