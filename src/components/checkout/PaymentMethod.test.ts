// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import PaymentMethod from "./PaymentMethod";
vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string, values?: { methods?: string }) =>
    values?.methods ? `${key}:${values.methods}` : key,
}));
vi.mock("@mui/material", () => ({
  Alert: ({ children }: { children: string }) => children,
}));
vi.mock("@/components/icons/PaymentMethodIcon", () => ({
  default: ({ type }: { type: string }) =>
    createElement("svg", { "data-method": type }),
}));
it("offers enabled methods as clickable radio rows with matching icons", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  const onMethodChange = vi.fn();
  const props = {
    method: "stripe" as const,
    onMethodChange,
    stripeEnabled: true,
    paypalEnabled: true,
  };
  try {
    act(() => root.render(createElement(PaymentMethod, props)));
    const rows = container.querySelectorAll("label");
    expect(rows).toHaveLength(2);
    expect(
      container.querySelector("input:checked")?.getAttribute("value"),
    ).toBe("stripe");
    expect(rows[1].textContent).toContain("settle.tenderWallet");
    expect(rows[1].querySelector('[data-method="paypal"]')).toBeTruthy();
    act(() => rows[1].click());
    expect(onMethodChange).toHaveBeenCalledWith("paypal");
    onMethodChange.mockClear();
    act(() =>
      root.render(
        createElement(PaymentMethod, { ...props, stripeEnabled: false }),
      ),
    );
    expect(onMethodChange).toHaveBeenCalledWith("paypal");
    expect(container.querySelectorAll("input[type=radio]")).toHaveLength(1);
    expect(
      container.querySelector("input:checked")?.getAttribute("value"),
    ).toBe("paypal");
  } finally {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
it("names every enabled test payment method in the checkout hint", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    act(() =>
      root.render(
        createElement(PaymentMethod, {
          method: "stripe",
          onMethodChange: vi.fn(),
          mockEnabled: true,
          stripeEnabled: true,
          paypalEnabled: true,
          stripeTest: true,
          paypalTest: true,
          showTestHint: true,
        }),
      ),
    );
    expect(container.textContent).toContain("settle.tenderTrialMock");
    expect(container.textContent).toContain("settle.tenderTrialStripe");
    expect(container.textContent).toContain("settle.tenderTrialPaypal");
  } finally {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
