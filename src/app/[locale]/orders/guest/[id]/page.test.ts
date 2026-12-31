// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import {
  readGuestOrderToken,
  saveGuestOrderToken,
} from "@/lib/checkout/guestOrderAccess";
import GuestOrderPage from "./page";

const { rpc, search } = vi.hoisted(() => ({
  rpc: vi.fn(),
  search: new URLSearchParams(),
}));
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "order-1" }),
  useSearchParams: () => search,
}));
vi.mock("next-intl", () => ({
  useLocale: () => "cn",
  useTranslations: (ns: string) => (key: string) => ns + "." + key,
}));
vi.mock("@/components/common/PageHero", () => ({ default: () => null }));
vi.mock("@/lib/auth/gen3BrowserClient", () => ({
  getGen3BrowserClient: () => ({ rpc }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  search.delete("token");
  sessionStorage.clear();
});
async function renderOrder(check: (element: HTMLDivElement) => Promise<void>) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const element = document.createElement("div");
  const root = createRoot(element);
  try {
    await act(async () => root.render(createElement(GuestOrderPage)));
    await check(element);
  } finally {
    act(() => root.unmount());
  }
}
const order = { id: "order-1", status: "PAID", total: 20, currency: "USD" };
it("copies the private link from a verified browser receipt", async () => {
  saveGuestOrderToken(order.id, "a+b");
  rpc.mockResolvedValueOnce({ data: order });
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  await renderOrder(async (element) => {
    expect(element.textContent).toContain(
      "bill.settle.anonHoldontoCurrentoneAnchor",
    );
    await act(async () => element.querySelector("button")!.click());
    expect(writeText).toHaveBeenCalledWith(
      window.location.origin + "/cn/orders/guest/order-1?token=a%2Bb",
    );
    expect(element.textContent).toContain("anonPurchaseAnchorDuplicated");
  });
});
it("offers manual copying if the browser blocks clipboard access", async () => {
  search.set("token", "receipt");
  rpc.mockResolvedValueOnce({ data: order });
  vi.stubGlobal("navigator", {});
  await renderOrder(async (element) => {
    await act(async () => element.querySelector("button")!.click());
    expect(element.querySelector("input")?.value).toContain("?token=receipt");
  });
});
it("does not copy or persist an invalid receipt", async () => {
  saveGuestOrderToken(order.id, "saved");
  search.set("token", "invalid");
  rpc.mockResolvedValueOnce({ data: null, error: { message: "invalid" } });
  await renderOrder(async (element) => {
    expect(element.querySelector("button")).toBeNull();
    expect(element.textContent).toContain("anonPurchaseBadAnchor");
    expect(readGuestOrderToken(order.id)).toBe("saved");
  });
});

it("shows pickup readiness alongside the guest payment status", async () => {
  saveGuestOrderToken(order.id, "test-token");
  rpc.mockResolvedValueOnce({
    data: { ...order, fulfillmentStatus: "READY_FOR_PICKUP" },
  });
  await renderOrder(async (element) => {
    expect(element.textContent).toContain("可取货");
  });
});

it("labels a paid order and displays its receipt details", async () => {
  saveGuestOrderToken(order.id, "test-token");
  rpc.mockResolvedValueOnce({
    data: { ...order, orderNumber: "AB1234", guestEmail: "guest@example.test" },
  });
  await renderOrder(async (element) => {
    expect(element.querySelector("h2")?.textContent).toBe("AB1234");
    expect(element.querySelector('[data-status="PAID"]')?.textContent).toBe(
      "已支付",
    );
    expect(element.querySelector("dl")?.textContent).toContain(
      "guest@example.test",
    );
    expect(element.querySelector("strong")?.textContent).toContain("20.00");
    expect(element.querySelector("a")).toBeNull();
  });
});

it("keeps payment and copy actions available for pending orders", async () => {
  saveGuestOrderToken(order.id, "test-token");
  rpc.mockResolvedValueOnce({
    data: { ...order, status: "PENDING_PAYMENT", paymentMethod: "paypal" },
  });
  await renderOrder(async (element) => {
    expect(element.querySelector("a")?.href).toContain(
      "step=payment&orderId=order-1&method=paypal",
    );
    expect(element.querySelector("button")).not.toBeNull();
  });
});
