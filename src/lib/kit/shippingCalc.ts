import { roundMoney } from "./money";
import { normalizeShippingCountry } from "./shippingCountry";

export const DEFAULT_SHIPPING_FEE = 10;

/** Stable label when a line has no active shipping template. */
export const SHIPPING_GROUP_FALLBACK_NAME = "Shipping";

export type ShippingOptionConfig = {
  name: string;
  basePrice: number;
  freeShippingQty: number | null;
  freeShippingAmount: number | null;
  perItemPrice: number;
  estimatedDays: number;
};

export type ShippingCalcItem = {
  quantity: number;
  unitPrice: number;
};

export type ShippingTemplateInput = {
  type: string;
  config: unknown;
  isActive?: boolean | null;
  name?: string | null;
};

export type ShippingQuoteOption = {
  optionIndex: number;
  name: string;
  fee: number;
  listFee: number;
  estimatedDays: number;
};

export type ShippingGroupQuote = {
  templateId: string;
  templateName: string;
  options: ShippingQuoteOption[];
  selectedIndex: number;
  fee: number;
};

export type StoredShippingBreakdownGroup = {
  templateId: string;
  originLabel: string;
  templateName: string;
  optionName: string;
  optionIndex: number;
  fee: number;
};

export type StoredShippingBreakdown = {
  groups: StoredShippingBreakdownGroup[];
};

export type ShippingCalcGroup = {
  templateId: string;
  type: string;
  template: ShippingTemplateInput | null;
  items: ShippingCalcItem[];
};

export function parseTemplateConfig(config: unknown): Record<string, unknown> {
  let value: unknown = config;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return {};
    }
  }
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return {};
}

export function resolveRegionConfig(
  config: unknown,
  country: string,
): Record<string, unknown> | undefined {
  const configObj = parseTemplateConfig(config);
  const normalizedCountry = normalizeShippingCountry(country);
  const regionConfig =
    (configObj[normalizedCountry] as Record<string, unknown> | undefined) ||
    (configObj.default as Record<string, unknown> | undefined);
  return regionConfig;
}

export function isTemplateActive(
  template?: { isActive?: boolean | null } | null,
): boolean {
  return Boolean(template && template.isActive !== false);
}

function toOptionConfig(
  value: Record<string, unknown>,
  fallbackName = "",
): ShippingOptionConfig {
  return {
    name: String(value.name || fallbackName),
    basePrice: Number(value.basePrice) || 0,
    freeShippingQty:
      value.freeShippingQty !== null && value.freeShippingQty !== undefined
        ? Number(value.freeShippingQty)
        : null,
    freeShippingAmount:
      value.freeShippingAmount !== null &&
      value.freeShippingAmount !== undefined
        ? Number(value.freeShippingAmount)
        : null,
    perItemPrice: Number(value.perItemPrice) || 0,
    estimatedDays: Number(value.estimatedDays) || 7,
  };
}

export function pickShippingOption(
  regionConfig: Record<string, unknown>,
  optionIndex = 0,
): ShippingOptionConfig | null {
  if (regionConfig.options && Array.isArray(regionConfig.options)) {
    const options = regionConfig.options as unknown[];
    if (options.length === 0) return null;
    // Invalid client index falls back to the first option (never free shipping).
    const safeIndex =
      Number.isInteger(optionIndex) &&
      optionIndex >= 0 &&
      optionIndex < options.length
        ? optionIndex
        : 0;
    const selected = options[safeIndex];
    if (!selected || typeof selected !== "object") return null;
    return toOptionConfig(selected as Record<string, unknown>);
  }
  return toOptionConfig(regionConfig);
}

export function calculateItemShippingFee(
  item: ShippingCalcItem,
  regionConfig: Record<string, unknown>,
  templateType: string,
  optionIndex = 0,
  templateSubtotal = item.unitPrice * item.quantity,
  ignoreFreeShipping = false,
): number {
  const config = pickShippingOption(regionConfig, optionIndex);
  if (!config) return 0;

  if (
    !ignoreFreeShipping &&
    config.freeShippingAmount &&
    templateSubtotal >= config.freeShippingAmount
  ) {
    return 0;
  }

  if (
    !ignoreFreeShipping &&
    config.freeShippingQty &&
    item.quantity >= config.freeShippingQty
  ) {
    return 0;
  }

  if (templateType === "fixed") {
    return config.basePrice;
  }

  return config.basePrice + (item.quantity - 1) * config.perItemPrice;
}

function optionSlotCount(regionConfig: Record<string, unknown>): number {
  if (Array.isArray(regionConfig.options)) {
    return Math.max(regionConfig.options.length, 1);
  }
  return 1;
}

function feeForGroupOption(
  group: ShippingCalcGroup,
  regionConfig: Record<string, unknown>,
  optionIndex: number,
  ignoreFreeShipping = false,
): number {
  const template = group.template;
  if (!template) return 0;
  const templateSubtotal = roundMoney(
    group.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0),
  );
  const shippingCosts = group.items.map((item) =>
    calculateItemShippingFee(
      item,
      regionConfig,
      template.type || group.type,
      optionIndex,
      templateSubtotal,
      ignoreFreeShipping,
    ),
  );
  if (group.type === "fixed") {
    return Math.max(...shippingCosts, 0);
  }
  return shippingCosts.reduce((sum, fee) => sum + fee, 0);
}

function fallbackGroupQuote(group: ShippingCalcGroup): ShippingGroupQuote {
  const templateName =
    group.template?.name?.trim() || SHIPPING_GROUP_FALLBACK_NAME;
  return {
    templateId: group.templateId,
    templateName,
    options: [
      {
        optionIndex: 0,
        name: SHIPPING_GROUP_FALLBACK_NAME,
        fee: DEFAULT_SHIPPING_FEE,
        listFee: DEFAULT_SHIPPING_FEE,
        estimatedDays: 7,
      },
    ],
    selectedIndex: 0,
    fee: DEFAULT_SHIPPING_FEE,
  };
}

function selectedOptionIndex(
  requested: number | undefined,
  optionCount: number,
): number {
  const index = requested || 0;
  return Number.isInteger(index) && index >= 0 && index < optionCount
    ? index
    : 0;
}

export function quoteGroupedShipping(
  groups: ShippingCalcGroup[],
  country: string,
  selectedOptions: Record<string, number> = {},
): ShippingGroupQuote[] {
  return groups.map((group) => {
    if (
      group.templateId === "no-template" ||
      !group.template ||
      !isTemplateActive(group.template)
    ) {
      return fallbackGroupQuote(group);
    }

    const template = group.template;
    const regionConfig = resolveRegionConfig(template.config, country);
    if (!regionConfig) return fallbackGroupQuote(group);

    const optionCount = optionSlotCount(regionConfig);
    const selectedIndex = selectedOptionIndex(
      selectedOptions[group.templateId],
      optionCount,
    );
    const options: ShippingQuoteOption[] = [];
    for (let optionIndex = 0; optionIndex < optionCount; optionIndex += 1) {
      const picked = pickShippingOption(regionConfig, optionIndex);
      options.push({
        optionIndex,
        name: picked?.name ?? "",
        fee: feeForGroupOption(group, regionConfig, optionIndex),
        listFee: feeForGroupOption(group, regionConfig, optionIndex, true),
        estimatedDays: picked?.estimatedDays ?? 7,
      });
    }
    const selected = options[selectedIndex];
    return {
      templateId: group.templateId,
      templateName: template.name?.trim() || SHIPPING_GROUP_FALLBACK_NAME,
      options,
      selectedIndex,
      fee: selected?.fee ?? 0,
    };
  });
}

export function toStoredShippingBreakdown(
  quotes: ShippingGroupQuote[],
): StoredShippingBreakdown {
  return {
    groups: quotes.map((group) => {
      const selected =
        group.options.find(
          (option) => option.optionIndex === group.selectedIndex,
        ) ?? group.options[0];
      return {
        templateId: group.templateId,
        originLabel: group.templateName,
        templateName: group.templateName,
        optionName: selected?.name ?? "",
        optionIndex: selected?.optionIndex ?? 0,
        fee: group.fee,
      };
    }),
  };
}

export function calculateGroupedShipping(
  groups: ShippingCalcGroup[],
  country: string,
  selectedOptions: Record<string, number> = {},
): number {
  return quoteGroupedShipping(groups, country, selectedOptions).reduce(
    (sum, group) => sum + group.fee,
    0,
  );
}

export function parseSelectedShippingOptions(
  raw: unknown,
): Record<string, number> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    const index = Number(value);
    if (!key || !Number.isInteger(index) || index < 0) continue;
    out[key] = index;
  }
  return out;
}
