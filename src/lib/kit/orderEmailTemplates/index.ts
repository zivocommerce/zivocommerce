import {
  PRIMARY_LANGUAGE,
  languageChain,
  pickByLanguage,
  urlLocaleToLang,
} from "../localeConfig";
import { orderEmailEn } from "./en";
import { orderEmailZh } from "./zh";
import { orderEmailJa } from "./ja";
import { orderEmailKo } from "./ko";

export type OrderEmailTemplate = { subject: string; body: string };

const BY_LANG: Record<string, Record<string, OrderEmailTemplate>> = {
  en: orderEmailEn,
  zh: orderEmailZh,
  ja: orderEmailJa,
  ko: orderEmailKo,
};

/** Langs with a full order-email pack. */
export const ORDER_EMAIL_LANGUAGES: readonly string[] = Object.keys(BY_LANG);

/** URL locale or lang code → content lang; empty means the shopper's language is unknown. */
function emailLang(locale?: string | null): string {
  const raw = (locale || "").trim();
  if (!raw) return PRIMARY_LANGUAGE;
  return urlLocaleToLang(raw) ?? raw;
}

const ITEMS_TABLE_HEADERS: Record<
  string,
  { product: string; quantity: string }
> = {
  en: { product: "Product", quantity: "Qty" },
  zh: { product: "商品名称", quantity: "数量" },
  ja: { product: "商品名", quantity: "数量" },
  ko: { product: "상품명", quantity: "수량" },
};

export function getOrderEmailTemplate(
  status: string,
  locale?: string | null,
): OrderEmailTemplate | null {
  const pack = pickByLanguage(BY_LANG, emailLang(locale));
  return pack[status] ?? BY_LANG.en[status] ?? null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function resolveLocalizedName(value: unknown, lang: string): string {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";

  const map = value as Record<string, unknown>;
  for (const key of languageChain(lang)) {
    const hit = map[key];
    if (typeof hit === "string" && hit.trim()) return hit.trim();
  }

  for (const hit of Object.values(map)) {
    if (typeof hit === "string" && hit.trim()) return hit.trim();
  }
  return "";
}

export type OrderEmailLineItem = {
  name: unknown;
  quantity: number;
};

/** Keep the table readable in a 600px email and the Dynamo outbox item small. */
export const ORDER_EMAIL_MAX_VISIBLE_ITEMS = 20;
export const ORDER_EMAIL_MAX_NAME_CHARS = 80;

const MORE_ITEMS_LABEL: Record<string, (count: number) => string> = {
  en: (n) => `…and ${n} more item${n === 1 ? "" : "s"}`,
  zh: (n) => `…另有 ${n} 件商品`,
  ja: (n) => `…ほか ${n} 点`,
  ko: (n) => `…외 ${n}개`,
};

export function ellipsizeEmailText(value: string, maxChars: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxChars) return trimmed;
  if (maxChars <= 1) return "…";
  return `${trimmed.slice(0, maxChars - 1).trimEnd()}…`;
}

/** Build an HTML table of order line items for email bodies. */
export function buildOrderItemsTableHtml(
  items: OrderEmailLineItem[],
  locale?: string | null,
): string {
  if (!items.length) return "";

  const lang = emailLang(locale);
  const headers = pickByLanguage(ITEMS_TABLE_HEADERS, lang);
  const visible = items.slice(0, ORDER_EMAIL_MAX_VISIBLE_ITEMS);
  const hiddenCount = items.length - visible.length;
  const fallbackName = lang.startsWith("zh") ? "商品" : "Product";

  const rows = visible
    .map((item) => {
      const name = ellipsizeEmailText(
        resolveLocalizedName(item.name, lang) || fallbackName,
        ORDER_EMAIL_MAX_NAME_CHARS,
      );
      const qty = Number.isFinite(item.quantity) ? item.quantity : 0;
      return `<tr><td style="padding:8px 12px;border:1px solid #e5e7eb;">${escapeHtml(
        name,
      )}</td><td style="padding:8px 12px;border:1px solid #e5e7eb;text-align:center;">${qty}</td></tr>`;
    })
    .join("");

  const moreRow =
    hiddenCount > 0
      ? `<tr><td colspan="2" style="padding:8px 12px;border:1px solid #e5e7eb;color:#6b7280;font-style:italic;">${escapeHtml(
          pickByLanguage(MORE_ITEMS_LABEL, lang)(hiddenCount),
        )}</td></tr>`
      : "";

  return `<table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px;">
<thead><tr>
<th style="padding:8px 12px;border:1px solid #e5e7eb;background:#f9fafb;text-align:left;">${escapeHtml(headers.product)}</th>
<th style="padding:8px 12px;border:1px solid #e5e7eb;background:#f9fafb;text-align:center;width:72px;">${escapeHtml(headers.quantity)}</th>
</tr></thead>
<tbody>${rows}${moreRow}</tbody>
</table>`;
}

const TRACKING_LABEL: Record<string, string> = {
  en: "Tracking",
  zh: "物流单号",
  ja: "追跡番号",
  ko: "운송장 번호",
};

export function renderOrderEmailTemplate(
  template: OrderEmailTemplate,
  vars: {
    orderNumber: string;
    siteName: string;
    statusLabel?: string;
    trackingNumber?: string;
    carrier?: string;
    itemsTable?: string;
    locale?: string;
  },
): { subject: string; body: string } {
  const lang = emailLang(vars.locale);
  const trackingLabel = pickByLanguage(TRACKING_LABEL, lang);

  const trackingBlock = vars.trackingNumber?.trim()
    ? `<p>${trackingLabel}: <strong>${vars.trackingNumber}</strong>${
        vars.carrier ? ` (${vars.carrier})` : ""
      }</p>`
    : "";

  const replace = (text: string, name: string) =>
    text
      .replace(/\{orderNumber\}/g, vars.orderNumber)
      .replace(/\{status\}/g, vars.statusLabel || "")
      .replace(/\{trackingBlock\}/g, trackingBlock)
      .replace(/\{itemsTable\}/g, vars.itemsTable || "")
      .replace(/\{siteName\}/g, () => name);

  return {
    subject: replace(template.subject, vars.siteName),
    body: replace(template.body, escapeHtml(vars.siteName)),
  };
}
