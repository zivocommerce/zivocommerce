import {
  getPrimaryContentLanguage,
  resolveLocalizedText,
} from "@/i18n/locales";

/** Product title for shipping admin tables. Follows the primary language, then other locales. */
export function shippingProductName(name: unknown): string {
  const text = resolveLocalizedText(name, getPrimaryContentLanguage()).trim();
  return text || "-";
}
