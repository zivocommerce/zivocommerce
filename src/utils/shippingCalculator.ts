import {
  DEFAULT_SHIPPING_FEE,
  quoteGroupedShipping,
  isTemplateActive,
  resolveRegionConfig,
  type ShippingGroupQuote,
  type ShippingOptionConfig,
} from "@/lib/kit/shippingCalc";
import {
  parsePriceFromJson,
  type PriceJson,
  type SupportedCurrency,
} from "@/lib/kit/resolveEffectivePrice";
import {
  isDigitalFulfillment,
  isExternalFulfillment,
} from "@/config/fulfillment";

type JSONValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JSONValue }
  | JSONValue[];

interface ShippingTemplate {
  id: string;
  name?: string | null;
  type: string;
  config: string | JSONValue;
  isActive?: boolean | null;
}

export type ShippingCartItem = {
  quantity: number;
  productSlug?: string;
  variantId?: string;
  product?: {
    fulfillmentType?: string | null;
  };
  variant: {
    price: JSONValue;
    salePrice?: JSONValue | null;
    shippingTemplateId?: string | null;
    shippingTemplate?: ShippingTemplate | null;
  };
};

type CartItem = ShippingCartItem;

export type CartShippingGroupQuote<
  T extends ShippingCartItem = ShippingCartItem,
> = ShippingGroupQuote & {
  items: T[];
};

function getItemPrice(item: CartItem, currency: SupportedCurrency): number {
  const list = parsePriceFromJson(item.variant.price as PriceJson, currency);
  const sale = parsePriceFromJson(
    item.variant.salePrice as PriceJson,
    currency,
  );
  if (sale > 0 && sale < list) return sale;
  return list;
}

/** False when a physical line has an active template that does not cover `country`. */
export function cartTemplatesCoverCountry(
  items: CartItem[],
  country: string,
): boolean {
  for (const item of items) {
    if (isDigitalFulfillment(item.product?.fulfillmentType)) continue;
    if (isExternalFulfillment(item.product?.fulfillmentType)) continue;
    const template = item.variant.shippingTemplate;
    if (!template || !isTemplateActive(template)) continue;
    if (!resolveRegionConfig(template.config, country)) return false;
  }
  return true;
}

export function quoteCartShipping<T extends ShippingCartItem>(
  items: T[],
  country: string,
  selectedOptions: Record<string, number> = {},
  currency: SupportedCurrency = "USD",
): { groups: CartShippingGroupQuote<T>[]; total: number } {
  const templateGroups: Record<
    string,
    { type: string; template: ShippingTemplate | null; items: T[] }
  > = {};

  items.forEach((item) => {
    const template = item.variant.shippingTemplate;
    if (!template || !isTemplateActive(template)) {
      const templateId = "no-template";
      if (!templateGroups[templateId]) {
        templateGroups[templateId] = {
          type: "fixed",
          template: null,
          items: [],
        };
      }
      templateGroups[templateId].items.push(item);
      return;
    }

    const templateId = template.id || "default";
    if (!templateGroups[templateId]) {
      templateGroups[templateId] = {
        type: template.type,
        template,
        items: [],
      };
    }
    templateGroups[templateId].items.push(item);
  });

  const ordered = Object.entries(templateGroups);
  const quotes = quoteGroupedShipping(
    ordered.map(([templateId, group]) => ({
      templateId,
      type: group.type,
      template: group.template
        ? {
            type: group.template.type,
            config: group.template.config,
            isActive: group.template.isActive,
            name: group.template.name,
          }
        : null,
      items: group.items.map((item) => ({
        quantity: item.quantity,
        unitPrice: getItemPrice(item, currency),
      })),
    })),
    country,
    selectedOptions,
  );

  const groups = ordered.map(([templateId, group], index) => {
    const quote = quotes[index];
    return {
      templateId,
      templateName: quote?.templateName ?? "",
      options: quote?.options ?? [],
      selectedIndex: quote?.selectedIndex ?? 0,
      fee: quote?.fee ?? 0,
      items: group.items,
    };
  });

  return {
    groups,
    total: groups.reduce((sum, group) => sum + group.fee, 0),
  };
}

export function calculateShipping(
  items: CartItem[],
  country: string,
  selectedOptions: Record<string, number> = {},
  currency: SupportedCurrency = "USD",
): number {
  return quoteCartShipping(items, country, selectedOptions, currency).total;
}

export function getShippingOptions(
  items: CartItem[],
  country: string,
): ShippingOptionConfig[] {
  const allOptions: ShippingOptionConfig[] = [];
  const seenOptions = new Set<string>();

  items.forEach((item) => {
    const template = item.variant.shippingTemplate;
    if (!template || !isTemplateActive(template)) return;

    const regionConfig = resolveRegionConfig(template.config, country);
    if (!regionConfig) return;

    if (regionConfig.options && Array.isArray(regionConfig.options)) {
      const options = regionConfig.options as unknown[];
      options.forEach((opt) => {
        const option = opt as Record<string, JSONValue>;
        const optionKey = `${option.name}-${option.basePrice}`;
        if (!seenOptions.has(optionKey)) {
          seenOptions.add(optionKey);
          allOptions.push({
            name: String(option.name || ""),
            basePrice: Number(option.basePrice) || 0,
            freeShippingQty:
              option.freeShippingQty !== null &&
              option.freeShippingQty !== undefined
                ? Number(option.freeShippingQty)
                : null,
            freeShippingAmount:
              option.freeShippingAmount !== null &&
              option.freeShippingAmount !== undefined
                ? Number(option.freeShippingAmount)
                : null,
            perItemPrice: Number(option.perItemPrice) || 0,
            estimatedDays: Number(option.estimatedDays) || 7,
          });
        }
      });
    }
  });

  return allOptions;
}

export { DEFAULT_SHIPPING_FEE };
