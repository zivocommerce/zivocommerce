import { SHIPPING_CARRIERS } from "./shippingCarriers";

export interface ShippingOption {
  name: string;
  basePrice: number;
  freeShippingQty: number | null;
  freeShippingAmount: number | null;
  perItemPrice: number;
  estimatedDays: number;
}

export interface RegionConfig {
  country: string;
  options: ShippingOption[];
}

export interface ShippingTemplatePreset {
  id: string;
  label: string;
  name: string;
  description: string;
  type: "quantity_based" | "weight" | "fixed";
  regions: RegionConfig[];
}

/** Quick shipping template presets — tweak after applying. */
export const SHIPPING_TEMPLATE_PRESETS: ShippingTemplatePreset[] = [
  {
    id: "per-item-ems",
    label: "Per item · EMS",
    name: "Per-item shipping",
    description:
      "Base price for the first item, extra fee for each additional item",
    type: "quantity_based",
    regions: [
      {
        country: "default",
        options: [
          {
            name: "EMS Express",
            basePrice: 10,
            perItemPrice: 5,
            freeShippingQty: null,
            freeShippingAmount: null,
            estimatedDays: 14,
          },
        ],
      },
    ],
  },
  {
    id: "fixed-flat",
    label: "Flat rate",
    name: "Flat-rate shipping",
    description:
      "One charge per order based on the highest base price in the template",
    type: "fixed",
    regions: [
      {
        country: "default",
        options: [
          {
            name: "EMS Express",
            basePrice: 10,
            perItemPrice: 0,
            freeShippingQty: null,
            freeShippingAmount: null,
            estimatedDays: 14,
          },
        ],
      },
    ],
  },
  {
    id: "free-over-amount",
    label: "Free over amount",
    name: "Free shipping over order amount",
    description: "No shipping fee when the cart subtotal reaches the threshold",
    type: "quantity_based",
    regions: [
      {
        country: "default",
        options: [
          {
            name: "EMS Express",
            basePrice: 15,
            perItemPrice: 5,
            freeShippingQty: null,
            freeShippingAmount: 100,
            estimatedDays: 14,
          },
        ],
      },
    ],
  },
  {
    id: "free-over-qty",
    label: "Free over quantity",
    name: "Free shipping over item count",
    description: "No shipping fee when the item count reaches the threshold",
    type: "quantity_based",
    regions: [
      {
        country: "default",
        options: [
          {
            name: "SF Express",
            basePrice: 12,
            perItemPrice: 4,
            freeShippingQty: 3,
            freeShippingAmount: null,
            estimatedDays: 7,
          },
        ],
      },
    ],
  },
  {
    id: "us-special",
    label: "US lane",
    name: "US-specific shipping",
    description: "Default global rate plus a separate US region",
    type: "quantity_based",
    regions: [
      {
        country: "default",
        options: [
          {
            name: "EMS Express",
            basePrice: 20,
            perItemPrice: 8,
            freeShippingQty: null,
            freeShippingAmount: null,
            estimatedDays: 14,
          },
        ],
      },
      {
        country: "US",
        options: [
          {
            name: "EMS Express",
            basePrice: 15,
            perItemPrice: 5,
            freeShippingQty: null,
            freeShippingAmount: 100,
            estimatedDays: 10,
          },
        ],
      },
    ],
  },
  {
    id: "economy-express",
    label: "Economy + express",
    name: "Two service levels",
    description: "Economy and express options at checkout",
    type: "quantity_based",
    regions: [
      {
        country: "default",
        options: [
          {
            name: "EMS Express",
            basePrice: 10,
            perItemPrice: 3,
            freeShippingQty: null,
            freeShippingAmount: null,
            estimatedDays: 14,
          },
          {
            name: "DHL Express",
            basePrice: 25,
            perItemPrice: 8,
            freeShippingQty: null,
            freeShippingAmount: null,
            estimatedDays: 5,
          },
        ],
      },
    ],
  },
];

export function getShippingTemplatePreset(
  id: string,
): ShippingTemplatePreset | undefined {
  return SHIPPING_TEMPLATE_PRESETS.find((item) => item.id === id);
}

export type ShippingTemplateFormState = {
  name: string;
  description: string;
  type: ShippingTemplatePreset["type"];
  isActive: boolean;
  regions: RegionConfig[];
};

export function createEmptyShippingTemplateForm(): ShippingTemplateFormState {
  const defaultCarrier = SHIPPING_CARRIERS[0];
  return {
    name: "",
    description: "",
    type: "quantity_based",
    isActive: true,
    regions: [
      {
        country: "default",
        options: [
          {
            name: defaultCarrier.name,
            basePrice: 0,
            freeShippingQty: null,
            freeShippingAmount: null,
            perItemPrice: 0,
            estimatedDays: defaultCarrier.estimatedDays,
          },
        ],
      },
    ],
  };
}
