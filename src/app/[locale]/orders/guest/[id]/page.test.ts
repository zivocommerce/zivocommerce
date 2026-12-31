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

it("shows guest order items, totals, address, and tracking", async () => {
  saveGuestOrderToken(order.id, "test-token");
  rpc.mockResolvedValueOnce({
    data: {
      ...order,
      orderNumber: "AB1234",
      guestEmail: "guest@example.test",
      fulfillmentStatus: "SHIPPED",
      deliveryMethod: "SHIPPING",
      shippingFee: 12,
      paymentMethod: "stripe",
      items: [
        {
          name: { zh: "摄像头", en: "Clip Webcam" },
          sku: "PX-WEBCAM",
          quantity: 1,
          unitPrice: 79,
          subtotal: 79,
        },
      ],
      shippingAddress: {
        firstName: "Guest",
        lastName: "Tester",
        addressLine1: "1 Test Street",
        city: "Shenzhen",
        country: "CN",
      },
      shipments: [
        {
          id: "ship-1",
          carrier: "SF Express",
          trackingNumber: "SFTEST1",
        },
      ],
      total: 91,
    },
  });
  await renderOrder(async (element) => {
    expect(element.textContent).toContain("摄像头");
    expect(element.textContent).toContain("已发货");
    expect(element.textContent).toContain("1 Test Street");
    expect(element.textContent).toContain("SFTEST1");
    expect(element.textContent).toContain("91.00");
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

it("saves the guest's choice once and updates the payment link only after success", async () => {
  saveGuestOrderToken(order.id, "test-token");
  let finish!: () => void;
  rpc
    .mockResolvedValueOnce({
      data: { ...order, status: "PENDING_PAYMENT", paymentMethod: "stripe" },
    })
    .mockResolvedValueOnce({
      data: {
        "payment.stripe.enabled": "true",
        "payment.paypal.enabled": "true",
      },
    })
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = () => resolve({ data: true });
        }),
    );
  await renderOrder(async (element) => {
    const select = element.querySelector("select")!;
    expect(select.value).toBe("stripe");
    const calls = rpc.mock.calls.length;
    act(() => {
      select.value = "paypal";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(rpc.mock.calls.length).toBe(calls + 1);
    expect(rpc).toHaveBeenLastCalledWith("set_pending_order_payment_method", {
      target_id: order.id,
      method: "paypal",
      access_token: "test-token",
    });
    expect(select.disabled).toBe(true);
    expect(element.querySelector("a")).toBeNull();
    await act(async () => finish());
    expect(select.value).toBe("paypal");
    expect(element.querySelector("a")?.href).toContain("method=paypal");
  });
});

it("allows replacing a disabled payment method without automatic retries", async () => {
  saveGuestOrderToken(order.id, "test-token");
  rpc
    .mockResolvedValueOnce({
      data: { ...order, status: "PENDING_PAYMENT", paymentMethod: "stripe" },
    })
    .mockResolvedValueOnce({ data: { "payment.paypal.enabled": "true" } })
    .mockResolvedValueOnce({ data: false });
  await renderOrder(async (element) => {
    const select = element.querySelector("select")!;
    expect(select.value).toBe("");
    expect(element.querySelector("a")).toBeNull();
    const calls = rpc.mock.calls.length;
    await act(async () => {
      select.value = "paypal";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(rpc.mock.calls.length).toBe(calls + 1);
    expect(select.disabled).toBe(false);
    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      "tenderReviseFault",
    );
  });
});
