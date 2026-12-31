import { describe, expect, it } from "vitest";
import { DEFAULT_SHIPPING_FEE } from "@/config/shippingCarriers";
import {
  calculateShipping,
  cartTemplatesCoverCountry,
  quoteCartShipping,
} from "./shippingCalculator";

describe("calculateShipping", () => {
  it("uses the default fee when items have no active template", () => {
    const fee = calculateShipping(
      [
        {
          quantity: 2,
          variant: { price: 20 },
        },
      ],
      "US",
    );
    expect(fee).toBe(DEFAULT_SHIPPING_FEE);
  });

  it("charges fixed template base price once for the group", () => {
    const fee = calculateShipping(
      [
        {
          quantity: 1,
          variant: {
            price: 50,
            shippingTemplate: {
              id: "tpl-fixed",
              type: "fixed",
              isActive: true,
              config: {
                US: { basePrice: 8, perItemPrice: 0 },
              },
            },
          },
        },
        {
          quantity: 2,
          variant: {
            price: 30,
            shippingTemplate: {
              id: "tpl-fixed",
              type: "fixed",
              isActive: true,
              config: {
                US: { basePrice: 8, perItemPrice: 0 },
              },
            },
          },
        },
      ],
      "US",
    );
    expect(fee).toBe(8);
  });

  it("applies free shipping when order amount threshold is met", () => {
    const fee = calculateShipping(
      [
        {
          quantity: 2,
          variant: {
            price: 60,
            shippingTemplate: {
              id: "tpl-amount",
              type: "fixed",
              isActive: true,
              config: {
                US: {
                  basePrice: 12,
                  perItemPrice: 0,
                  freeShippingAmount: 100,
                },
              },
            },
          },
        },
      ],
      "US",
    );
    expect(fee).toBe(0);
  });

  it("adds per-item fees for non-fixed templates", () => {
    const fee = calculateShipping(
      [
        {
          quantity: 3,
          variant: {
            price: 10,
            shippingTemplate: {
              id: "tpl-qty",
              type: "quantity",
              isActive: true,
              config: {
                US: { basePrice: 5, perItemPrice: 2 },
              },
            },
          },
        },
      ],
      "US",
    );
    // base 5 + (3 - 1) * 2
    expect(fee).toBe(9);
  });

  it("uses the selected option index instead of always the first option", () => {
    const template = {
      id: "tpl-opts",
      type: "fixed" as const,
      isActive: true,
      config: {
        US: {
          options: [
            { name: "Standard", basePrice: 8, perItemPrice: 0 },
            { name: "Express", basePrice: 20, perItemPrice: 0 },
          ],
        },
      },
    };
    const items = [
      {
        quantity: 1,
        variant: { price: 50, shippingTemplate: template },
      },
    ];
    expect(calculateShipping(items, "US", { "tpl-opts": 0 })).toBe(8);
    expect(calculateShipping(items, "US", { "tpl-opts": 1 })).toBe(20);
  });

  it("reports when an active template does not cover the address country", () => {
    const items = [
      {
        quantity: 1,
        variant: {
          price: 50,
          shippingTemplate: {
            id: "tpl-cn",
            type: "fixed",
            isActive: true,
            config: { CN: { basePrice: 8, perItemPrice: 0 } },
          },
        },
      },
    ];
    expect(cartTemplatesCoverCountry(items, "CN")).toBe(true);
    expect(cartTemplatesCoverCountry(items, "US")).toBe(false);
  });

  it("quotes each template group and sums the selected fees", () => {
    const hk = {
      id: "hk",
      name: "HK Post",
      type: "fixed" as const,
      isActive: true,
      config: {
        US: {
          options: [
            {
              name: "Postal",
              basePrice: 20,
              perItemPrice: 0,
              estimatedDays: 10,
            },
            {
              name: "Express",
              basePrice: 35,
              perItemPrice: 0,
              estimatedDays: 4,
            },
          ],
        },
      },
    };
    const cn = {
      id: "cn",
      name: "CN SF",
      type: "fixed" as const,
      isActive: true,
      config: {
        US: {
          options: [
            { name: "SF", basePrice: 0, perItemPrice: 0, estimatedDays: 5 },
          ],
        },
      },
    };
    const items = [
      { quantity: 1, variant: { price: 10, shippingTemplate: hk } },
      { quantity: 2, variant: { price: 10, shippingTemplate: hk } },
      { quantity: 1, variant: { price: 10, shippingTemplate: cn } },
    ];
    const quoted = quoteCartShipping(items, "US", { hk: 1, cn: 0 });
    expect(quoted.total).toBe(35);
    expect(calculateShipping(items, "US", { hk: 1, cn: 0 })).toBe(35);
    const hkGroup = quoted.groups.find((group) => group.templateId === "hk");
    expect(hkGroup?.options.map((option) => option.fee)).toEqual([20, 35]);
    expect(hkGroup?.selectedIndex).toBe(1);
    expect(hkGroup?.fee).toBe(35);
    const cnGroup = quoted.groups.find((group) => group.templateId === "cn");
    expect(cnGroup?.options).toHaveLength(1);
    expect(cnGroup?.fee).toBe(0);
    expect(cnGroup?.options[0]?.name).toBe("SF");
  });

  it("keeps a no-template group so the parts add up to the total", () => {
    const items = [{ quantity: 2, variant: { price: 20 } }];
    const quoted = quoteCartShipping(items, "US");
    expect(quoted.groups).toHaveLength(1);
    expect(quoted.groups[0]?.templateId).toBe("no-template");
    expect(quoted.groups[0]?.fee).toBe(DEFAULT_SHIPPING_FEE);
    expect(quoted.total).toBe(calculateShipping(items, "US"));
  });

  it("quotes per-item fees for every option index", () => {
    const items = [
      {
        quantity: 3,
        variant: {
          price: 10,
          shippingTemplate: {
            id: "tpl-qty",
            type: "quantity",
            isActive: true,
            config: {
              US: {
                options: [
                  { name: "Economy", basePrice: 5, perItemPrice: 2 },
                  { name: "Express", basePrice: 8, perItemPrice: 1 },
                ],
              },
            },
          },
        },
      },
    ];
    const quoted = quoteCartShipping(items, "US", { "tpl-qty": 1 });
    expect(quoted.groups[0]?.options.map((option) => option.fee)).toEqual([
      9, 10,
    ]);
    expect(quoted.total).toBe(10);
    expect(calculateShipping(items, "US", { "tpl-qty": 0 })).toBe(9);
  });

  it("keeps the original fee when free shipping zeros the charged amount", () => {
    const items = [
      {
        quantity: 1,
        variant: {
          price: 200,
          shippingTemplate: {
            id: "tpl-free",
            type: "fixed" as const,
            isActive: true,
            config: {
              US: {
                options: [
                  {
                    name: "Device flat rate $12",
                    basePrice: 12,
                    freeShippingAmount: 200,
                  },
                ],
              },
            },
          },
        },
      },
    ];
    const quoted = quoteCartShipping(items, "US");
    expect(quoted.total).toBe(0);
    expect(quoted.groups[0]?.options[0]?.fee).toBe(0);
    expect(quoted.groups[0]?.options[0]?.listFee).toBe(12);
  });
});
