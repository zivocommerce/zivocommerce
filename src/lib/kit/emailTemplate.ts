import {
  defaultSiteName,
  defaultSiteTagline,
  defaultSiteUrl,
} from "./siteBrandDefaults";

export type EmailBranding = {
  siteName: string;
  siteUrl: string;
  tagline: string;
  locale?: string;
  statusLabel?: string;
};

const FOOTER_COPY: Record<string, { reserved: string; visit: string }> = {
  en: { reserved: "All rights reserved.", visit: "Open the store site" },
  zh: { reserved: "保留所有权利。", visit: "打开商店网站" },
  ja: { reserved: "無断転載を禁じます。", visit: "店のサイトを開く" },
  ko: { reserved: "모든 권리 보유.", visit: "매장 사이트 열기" },
  cn: { reserved: "保留所有权利。", visit: "打开商店网站" },
  jp: { reserved: "無断転載を禁じます。", visit: "店のサイトを開く" },
  kr: { reserved: "모든 권리 보유.", visit: "매장 사이트 열기" },
};

function defaultBranding(): EmailBranding {
  return {
    siteName: defaultSiteName(),
    siteUrl: defaultSiteUrl(),
    tagline: defaultSiteTagline(),
  };
}

export function getEmailTemplate(
  content: string,
  branding: EmailBranding = defaultBranding(),
): string {
  const { siteName, siteUrl, tagline } = branding;
  const footer = FOOTER_COPY[branding.locale || ""] || FOOTER_COPY.en;

  const url = URL.canParse(siteUrl) ? new URL(siteUrl) : null;
  const link =
    url &&
    ["http:", "https:"].includes(url.protocol) &&
    !url.username &&
    !url.password
      ? `<p><a href="${escapeHtml(url.href)}">${escapeHtml(footer.visit)}</a></p>`
      : "";

  return `<div>
  <h2>${escapeHtml(siteName)}</h2>
  ${tagline ? `<p>${escapeHtml(tagline)}</p>` : ""}
  <hr>
  ${branding.statusLabel ? `<p><strong>${escapeHtml(branding.statusLabel)}</strong></p>` : ""}
  ${content}
  <hr>
  ${link}
  <p><small>&copy; ${escapeHtml(siteName)}. ${escapeHtml(footer.reserved)}</small></p>
</div>`;
}

export function renderAdminEmailHtml(
  text: string,
  branding: EmailBranding | null,
): string {
  const markup = `<p>${escapeHtml(text).replace(/\r\n?|\n/g, "<br>")}</p>`;
  return branding ? getEmailTemplate(markup, branding) : markup;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/g, "")
    .replace(/<\/p>/g, "\n\n")
    .replace(/<br\s*\/?>/g, "\n")
    .replace(/<\/(?:th|td)>/g, " ")
    .replace(/<\/tr>/g, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&copy;/g, "©")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n /g, "\n")
    .trim();
}
