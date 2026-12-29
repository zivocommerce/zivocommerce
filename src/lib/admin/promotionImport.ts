import type { VariantRule } from "@/lib/kit/resolveEffectivePrice";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const RULE_TYPES = new Set(["PERCENTAGE", "FIXED_PRICE", "FIXED_AMOUNT"]);

export type PromotionImportScheduleInput = {
  startDate?: string;
  endDate?: string;
  startOffsetDays?: number;
  endOffsetDays?: number;
};

/** Resolve ISO start/end. Prefer explicit dates; otherwise offsets from import time. */
export function resolvePromotionWindow(
  item: PromotionImportScheduleInput,
  now = new Date(),
): { startDate: string; endDate: string } | null {
  const explicitStart = item.startDate?.trim();
  const explicitEnd = item.endDate?.trim();
  if (explicitStart && explicitEnd) {
    const start = new Date(explicitStart);
    const end = new Date(explicitEnd);
    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      start >= end
    ) {
      return null;
    }
    return { startDate: start.toISOString(), endDate: end.toISOString() };
  }

  const startOffset = item.startOffsetDays ?? -1;
  const endOffset = item.endOffsetDays ?? 180;
  const start = new Date(now.getTime() + startOffset * MS_PER_DAY);
  const end = new Date(now.getTime() + endOffset * MS_PER_DAY);
  if (start >= end) return null;
  return { startDate: start.toISOString(), endDate: end.toISOString() };
}

/** Keep unique slugs that already exist in the catalog. */
export function filterKnownProductSlugs(
  slugs: unknown,
  existing: Set<string>,
): string[] {
  if (!Array.isArray(slugs)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of slugs) {
    if (typeof raw !== "string") continue;
    const slug = raw.trim();
    if (!slug || seen.has(slug) || !existing.has(slug)) continue;
    seen.add(slug);
    out.push(slug);
  }
  return out;
}

/** Parse SKU or product-wide offer rules from an official promotion pack. */
export function parseItemVariantRules(
  value: unknown,
): Record<string, VariantRule> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const rules: Record<string, VariantRule> = {};
  for (const [rawKey, rawRule] of Object.entries(
    value as Record<string, unknown>,
  )) {
    const key = rawKey.trim();
    if (
      !key ||
      !rawRule ||
      typeof rawRule !== "object" ||
      Array.isArray(rawRule)
    ) {
      return null;
    }
    const rule = rawRule as { discountType?: unknown; discountValue?: unknown };
    const discountType = rule.discountType;
    const discountValue = Number(rule.discountValue);
    if (typeof discountType !== "string" || !RULE_TYPES.has(discountType)) {
      return null;
    }
    if (!Number.isFinite(discountValue) || discountValue <= 0) return null;
    if (discountType === "PERCENTAGE" && discountValue >= 100) return null;
    rules[key] = {
      discountType: discountType as VariantRule["discountType"],
      discountValue,
    };
  }
  return Object.keys(rules).length ? rules : null;
}

/** Keep rules whose product slug or variant id is in the current catalog. */
export function filterItemVariantRules(
  rules: Record<string, VariantRule>,
  matchedSlugs: Set<string>,
  knownVariantIds: Set<string>,
): Record<string, VariantRule> {
  const out: Record<string, VariantRule> = {};
  for (const [key, rule] of Object.entries(rules)) {
    if (key.startsWith("product:")) {
      if (matchedSlugs.has(key.slice("product:".length))) out[key] = rule;
      continue;
    }
    if (knownVariantIds.has(key)) out[key] = rule;
  }
  return out;
}

/** Variant ids covered by SKU rules and product-wide rules. */
export function variantIdsFromRules(
  rules: Record<string, VariantRule>,
  variantsBySlug: Map<string, Array<{ id: string }>>,
): string[] {
  const ids = new Set<string>();
  for (const key of Object.keys(rules)) {
    if (key.startsWith("product:")) {
      for (const variant of variantsBySlug.get(key.slice("product:".length)) ??
        []) {
        ids.add(variant.id);
      }
      continue;
    }
    ids.add(key);
  }
  return [...ids];
}
