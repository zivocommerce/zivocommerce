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

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin: 0; padding: 0; font-family: Arial, sans-serif; background-color: #f4f4f4;">
  <table width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color: #f4f4f4;">
    <tr>
      <td align="center" style="padding: 20px 0;">
        <table width="600" cellpadding="0" cellspacing="0" border="0" style="background-color: #ffffff; max-width: 600px;">
          <tr>
            <td style="background-color: #e8ddd0; padding: 30px 20px; text-align: center;">
              <h1 style="color: #1d1d1f; font-size: 28px; font-weight: bold; margin: 0; letter-spacing: 1px;">${escapeHtml(siteName)}</h1>
              <p style="color: #1d1d1f; font-size: 14px; margin: 5px 0 0 0;">${escapeHtml(tagline)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding: 40px 30px; color: #333333; line-height: 1.6;">
              ${content}
            </td>
          </tr>
          <tr>
            <td style="background-color: #2c2c2c; color: #999999; padding: 20px; text-align: center; font-size: 12px;">
              <p style="margin: 0 0 10px 0;">&copy; ${escapeHtml(siteName)}. ${escapeHtml(footer.reserved)}</p>
              <p style="margin: 0;"><a href="${escapeHtml(siteUrl)}" style="color: #D2691E; text-decoration: none;">${escapeHtml(footer.visit)}</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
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
    .replace(/<[^>]*>/g, "")
    .replace(/&copy;/g, "©")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\n\s+/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n /g, "\n")
    .trim();
}
