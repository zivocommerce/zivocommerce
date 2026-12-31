// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import PayPalPaymentPanel from "./PayPalPaymentPanel";

const api = vi.hoisted(() => ({
  request: vi.fn(),
  router: { replace: vi.fn() },
}));
vi.mock("next/navigation", () => ({ useRouter: () => api.router }));
vi.mock("next-intl", () => ({ useTranslations: () => (key: string) => key }));
vi.mock("@/components/common/Loading", () => ({ default: () => null }));
vi.mock("@/lib/commerce/gen3PaymentClient", () => ({
  paymentOrderBody: (orderId: string) => ({ orderId }),
  gen3PaymentRequest: api.request,
}));
vi.mock("@paypal/react-paypal-js", () => ({
  PayPalScriptProvider: ({ children }: { children: ReactNode }) => children,
  PayPalButtons: ({
    onApprove,
  }: {
    onApprove: (data: { orderID: string }) => Promise<void>;
  }) =>
    createElement(
      "button",
      { id: "pay", onClick: () => onApprove({ orderID: "PP1" }) },
      "Pay",
    ),
}));
let container: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
async function mount() {
  container = document.createElement("div");
  root = createRoot(container);
  await act(async () =>
    root.render(
      createElement(PayPalPaymentPanel, { orderId: "order", locale: "en" }),
    ),
  );
}
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", async () =>
    Response.json({ live: true, clientId: "test" }),
  );
  api.request.mockReset().mockResolvedValue({ received: false });
  api.router.replace.mockReset();
  sessionStorage.clear();
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it("blocks duplicate approvals and redirects after a delayed webhook", async () => {
  vi.stubGlobal("fetch", async () =>
    Response.json({ live: false, clientId: "test" }),
  );
  await mount();
  expect(container.textContent).toContain("tenderWalletTrialPennant");
  api.request.mockRejectedValueOnce(new Error("lost response"));
  const pay = container.querySelector<HTMLButtonElement>("#pay")!;
  await act(async () => {
    pay.click();
    pay.click();
  });
  expect(container.querySelector("#pay")).toBeNull();
  expect(container.textContent).toContain("tenderWalletHolding");
  expect(container.textContent).not.toContain("tenderWalletTrialPennant");
  expect(container.querySelectorAll('[role="status"]')).toHaveLength(1);
  api.request.mockResolvedValueOnce({ received: true });
  await act(async () => vi.advanceTimersByTimeAsync(2000));
  expect(api.router.replace).toHaveBeenCalledWith(
    expect.stringContaining("paid=paypal"),
  );
  expect(
    api.request.mock.calls.filter(([, body]) => body.paypalOrderId),
  ).toHaveLength(1);
});
it("keeps a refresh and manual checks read-only after an uncertain capture", async () => {
  await mount();
  await act(async () =>
    container.querySelector<HTMLButtonElement>("#pay")!.click(),
  );
  act(() => root.unmount());
  api.request.mockClear();
  await mount();
  await act(async () => vi.advanceTimersByTimeAsync(14000));
  expect(container.textContent).toContain("tenderWalletPending");
  expect(container.querySelector("#pay")).toBeNull();
  api.request.mockResolvedValueOnce({ received: true });
  await act(async () => container.querySelector("button")!.click());
  expect(
    api.request.mock.calls.every(([, body]) => body.checkOnly === true),
  ).toBe(true);
  expect(api.router.replace).toHaveBeenCalledTimes(1);
});
vi.mock("@mui/material", () => ({
  CircularProgress: () => createElement("span"),
  Alert: ({ action, children }: { action: ReactNode; children: ReactNode }) =>
    createElement("div", null, children, action),
  Button: ({
    onClick,
    children,
  }: {
    onClick: () => void;
    children: ReactNode;
  }) => createElement("button", { onClick }, children),
}));
