// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import ShippingMethod from "./ShippingMethod";

vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => key,
}));
vi.mock("next/image", () => ({
  default: ({ alt }: { alt: string }) => createElement("img", { alt }),
}));
vi.mock("@mui/material", () => ({
  Button: ({ children }: { children: string }) =>
    createElement("button", { type: "button" }, children),
  Dialog: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open ? createElement("div", null, children) : null,
  DialogActions: ({ children }: { children: ReactNode }) =>
    createElement("div", null, children),
  DialogContent: ({ children }: { children: ReactNode }) =>
    createElement("div", null, children),
  DialogTitle: ({ children }: { children: string }) =>
    createElement("h2", null, children),
  Radio: () => createElement("input", { type: "radio" }),
  RadioGroup: ({ children }: { children: React.ReactNode }) =>
    createElement("div", null, children),
  FormControlLabel: ({ label }: { label: ReactNode }) =>
    createElement("label", null, label),
}));

it("strikes through the original shipping fee when the charged fee is free", () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    act(() =>
      root.render(
        createElement(ShippingMethod, {
          onSelect: vi.fn(),
          groups: [
            {
              templateId: "devices",
              originLabel: "Devices",
              selectedIndex: 0,
              items: [
                {
                  id: "line-1",
                  quantity: 1,
                  product: { name: { en: "Clip Webcam" } },
                  variant: { attributes: {} },
                },
              ],
              options: [
                {
                  optionIndex: 0,
                  name: "Device flat rate $12",
                  fee: 0,
                  listFee: 12,
                  estimatedDays: 5,
                },
              ],
            },
          ],
        }),
      ),
    );
    const recap = container.querySelector(".zivo-freight-recap-levy");
    expect(recap?.querySelector("s")?.textContent).toContain("12");
    expect(recap?.textContent).toContain("settle.gratisFreight");
  } finally {
    act(() => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  }
});
