import { getOrderStatusLabel } from "@/config/orderStatus";
import { ORDER_EMAIL_STATUS_OPTIONS } from "@/config/emailModule";
import { getSiteDisplayName, type SiteSettings } from "@/config/siteSettings";
import { getEmailTemplate, htmlToPlainText } from "./emailTemplate";
import { LOCALE_DEFINITIONS } from "./localeConfig";
import {
  getOrderEmailTemplate,
  renderOrderEmailTemplate,
  type OrderEmailLineItem,
} from "./orderEmailTemplates";

export function renderOrderMail(
  settings: SiteSettings,
  locale: string,
  order: {
    status: string;
    orderNumber: string;
    trackingNumber?: string;
    carrier?: string;
    items?: OrderEmailLineItem[];
    currency?: string;
  },
) {
  const template = getOrderEmailTemplate(order.status, locale);
  if (!template) return null;
  const status = ORDER_EMAIL_STATUS_OPTIONS.find((key) => key === order.status);
  const language =
    LOCALE_DEFINITIONS.find((item) => item.url === locale)?.lang ?? locale;
  const siteName = getSiteDisplayName(settings, locale);
  const rendered = renderOrderEmailTemplate(template, {
    ...order,
    siteName,
    locale,
  });
  return {
    siteName,
    subject: rendered.subject.replace(/[\r\n]+/g, " "),
    html: getEmailTemplate(rendered.body, {
      siteName,
      statusLabel: status ? getOrderStatusLabel(status, language) : undefined,
      siteUrl: settings.url,
      tagline: settings.tagline,
      locale,
    }),
    text: htmlToPlainText(rendered.body),
  };
}
