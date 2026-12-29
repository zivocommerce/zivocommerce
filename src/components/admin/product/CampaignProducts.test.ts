// @vitest-environment jsdom
import { createRequire } from "node:module";
vi.mock("@mui/material", () => createRequire(import.meta.url)("@mui/material"));
import React, { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import CampaignProducts from "./CampaignProducts";

vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (key: string) => key,
}));

it("renders flat SKU rows, separates membership from selection and scopes bulk edits to filtered rows", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const onChange = vi.fn();
  const rules = {
    red: { discountType: "FIXED_PRICE" as const, discountValue: 50 },
  };
  try {
    await act(async () =>
      root.render(
        createElement(CampaignProducts, {
          products: [
            {
              slug: "sample-product",
              label: "Sample Product",
              image: "/sample-product.png",
              brand: "Sample Brand",
              category: "Sample Category",
              variants: [
                { id: "red", sku: "C1", name: "Black", stock: 2, price: 60 },
                {
                  id: "blue",
                  sku: "C2",
                  name: "Silver",
                  stock: 0,
                  price: 60,
                },
              ],
            },
          ],
          rules,
          savedRules: {},
          currency: "USD",
          campaignId: "editing",
          campaigns: [
            {
              id: "editing",
              name: { en: "Current" },
              startDate: "2000-01-01",
              endDate: "9999-01-01",
              isActive: true,
              productSlugs: ["sample-product"],
              discountType: "ITEM_RULES",
              discountValue: 0,
              variantRules: {
                red: { discountType: "FIXED_PRICE", discountValue: 55 },
                blue: { discountType: "FIXED_PRICE", discountValue: 55 },
              },
            },
            {
              id: "other",
              name: { en: "Winter" },
              startDate: "2000-01-01",
              endDate: "9999-01-01",
              isActive: true,
              productSlugs: ["sample-product"],
              discountType: "ITEM_RULES",
              discountValue: 0,
              variantRules: {
                blue: { discountType: "PERCENTAGE", discountValue: 10 },
              },
            },
          ],
          onChange,
        }),
      ),
    );

    const boxes = () =>
      host.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]');
    const selectAll = host.querySelector<HTMLInputElement>(
      'thead input[type="checkbox"]',
    )!;
    const click = async (element: HTMLElement) => {
      await act(async () => element.click());
    };
    const action = (key: string) =>
      Array.from(host.querySelectorAll("button")).find(
        (b) => b.textContent === key,
      )!;
    const rows = host.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(2);
    rows.forEach((row, i) => {
      expect(row.children).toHaveLength(5);
      expect(row.children[1].textContent).toBe(
        i ? "Sample ProductSilver" : "Sample ProductBlack",
      );
      expect(row.querySelector("img")?.getAttribute("src")).toBe(
        "/sample-product.png",
      );
    });
    expect(rows[0].children[3].textContent).toContain("$50.00");
    expect(rows[0].children[2].textContent).toContain("$60.00");
    expect(rows[1].children[3].textContent).toContain("$54.00");
    expect(rows[0].children[3].textContent).toContain(
      "marketing.savedOffer$55.00",
    );
    expect(rows[1].children[3].textContent).toContain("Winter$54.00");
    const dots = host.querySelectorAll('[aria-label="marketing.livePrice"]');
    expect(dots).toHaveLength(2);
    expect(dots[0].nextElementSibling?.textContent).toBe("$55.00");
    expect(dots[1].nextElementSibling?.textContent).toBe("$54.00");
    expect(host.textContent).not.toContain("marketing.livePrice");
    expect(boxes()).toHaveLength(2);
    expect(boxes()[0].checked).toBe(false);
    expect(host.textContent).toContain("marketing.inThisOffer");
    expect(host.textContent).toContain("marketing.notInOffer");
    expect(rows[1].children[3].textContent).toContain("Winter");

    await click(boxes()[0]);
    expect(onChange).not.toHaveBeenCalled();
    await click(action("marketing.removeSelected"));
    expect(onChange).toHaveBeenCalledWith({});
    onChange.mockClear();
    await click(selectAll);
    expect(Array.from(boxes()).every((b) => b.checked)).toBe(true);
    const search = host.querySelector<HTMLInputElement>(
      'input[placeholder="marketing.skuSearch"]',
    )!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        "value",
      )!.set!.call(search, "silver");
      search.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(host.textContent).not.toContain("Black");
    expect(host.textContent).toContain("Silver");
    expect(boxes()[0].checked).toBe(false);
    await click(selectAll);
    expect(onChange).not.toHaveBeenCalled();
    const amount = host.querySelector<HTMLInputElement>(
      'input[type="number"]',
    )!;
    const fill = async (value: string) => {
      await act(async () => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )!.set!.call(amount, value);
        amount.dispatchEvent(new Event("input", { bubbles: true }));
      });
    };
    await fill("100");
    expect(action("marketing.applySelected").disabled).toBe(true);
    await fill("20");
    await click(action("marketing.applySelected"));
    expect(onChange).toHaveBeenCalledWith({
      ...rules,
      blue: { discountType: "PERCENTAGE", discountValue: 20 },
    });
    expect(boxes()[0].checked).toBe(false);
    onChange.mockClear();
    await click(action("marketing.resetSkuFilters"));
    expect(boxes()).toHaveLength(2);
    expect(search.value).toBe("");
    expect(onChange).not.toHaveBeenCalled();
    const confirm = vi
      .spyOn(window, "confirm")
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    await click(action("marketing.restoreOffers"));
    expect(onChange).not.toHaveBeenCalled();
    await click(action("marketing.restoreOffers"));
    expect(onChange).toHaveBeenCalledWith({});
    confirm.mockRestore();
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});

it("shows a single regular price and reveals overlapping prices on demand", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  const { default: VariantPrice } = await import("./VariantPrice");
  const props = {
    productSlug: "sample-product",
    variantId: "red",
    price: 290,
    currency: "USD",
  };
  const base = {
    name: { en: "Sample Product" },
    id: "a",
    productSlugs: ["sample-product"],
    isActive: true,
    startDate: "2000-01-01",
    endDate: "9999-01-01",
    discountType: "ITEM_RULES",
    discountValue: 0,
    variantRules: {
      red: { discountType: "PERCENTAGE" as const, discountValue: 15 },
    },
  };
  try {
    await act(async () =>
      root.render(createElement(VariantPrice, { ...props, campaigns: [] })),
    );
    expect(host.textContent).toBe("USD $290.00");
    expect(host.querySelector("del")).toBeNull();
    await act(async () =>
      root.render(
        createElement(VariantPrice, {
          ...props,
          campaigns: [
            base,
            {
              ...base,
              id: "b",
              name: { en: "Special offers" },
              discountType: "ITEM_RULES",
              discountValue: 0,
              variantRules: {
                red: { discountType: "FIXED_PRICE", discountValue: 210 },
              },
            },
          ],
        }),
      ),
    );
    expect(host.querySelector("del")?.textContent).toBe("USD $290.00");
    expect(host.textContent).toContain("USD $210.00");
    expect(host.textContent).not.toContain("Sample Product");
    const button = host.querySelector("button")!;
    button.getBoundingClientRect = () => new DOMRect(10, 10, 90, 30);
    await act(async () => button.click());
    expect(document.body.textContent).toContain(
      "Special offersmarketing.appliedOffer",
    );
    expect(document.body.textContent).toContain("Sample ProductUSD $246.50");
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
