// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import CheckoutPaymentStep from "./CheckoutPaymentStep";

vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => key,
}));
vi.mock("@mui/material", () => ({
  Alert: ({ children }: { children: string }) => children,
}));
vi.mock("@/components/checkout/MockPaymentPanel", () => ({
  default: () => createElement("div", null, "mock-panel"),
}));
vi.mock("@/components/checkout/StripePaymentPanel", () => ({
  default: () => createElement("div", null, "stripe-panel"),
}));
vi.mock("@/components/checkout/PayPalPaymentPanel", () => ({
  default: () => createElement("div", null, "paypal-panel"),
}));
vi.mock("@/components/icons/PaymentMethodIcon", () => ({
  default: () => null,
}));

const props = {
  orderId: "order-1",
  locale: "en",
  method: "stripe",
  order: { status: "PENDING_PAYMENT", currency: "USD", total: 91 },
  methods: {
    stripe: true,
    paypal: true,
    mock: false,
    stripeTest: true,
    paypalTest: true,
  },
};

function mount() {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  return {
    container,
    root,
    cleanup() {
      act(() => root.unmount());
      container.remove();
      vi.unstubAllGlobals();
    },
  };
}

it("renders only the chosen panel, with no second payment selector", () => {
  const { container, root, cleanup } = mount();
  try {
    act(() => root.render(createElement(CheckoutPaymentStep, props)));
    expect(container.textContent).toBe("stripe-panel");
    expect(container.querySelector("select,input")).toBeNull();
    act(() =>
      root.render(
        createElement(CheckoutPaymentStep, { ...props, method: "paypal" }),
      ),
    );
    expect(container.textContent).toBe("paypal-panel");
  } finally {
    cleanup();
  }
});

it("does not open a disabled payment provider", () => {
  const { container, root, cleanup } = mount();
  try {
    act(() =>
      root.render(
        createElement(CheckoutPaymentStep, {
          ...props,
          methods: { ...props.methods, stripe: false },
        }),
      ),
    );
    expect(container.textContent).toBe("settle.tenderOffline");
  } finally {
    cleanup();
  }
});
