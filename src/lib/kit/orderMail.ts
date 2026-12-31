import {
  ORDER_EMAIL_STATUS_OPTIONS,
  type OrderEmailStatus,
} from "@/config/emailModule";
import { getSiteDisplayName, type SiteSettings } from "@/config/siteSettings";
import { getEmailTemplate, htmlToPlainText } from "./emailTemplate";
import { LOCALE_DEFINITIONS, type KnownLocale } from "./localeConfig";
import {
  getOrderEmailTemplate,
  renderOrderEmailTemplate,
} from "./orderEmailTemplates";

export type OrderSample = { status: OrderEmailStatus; locale: KnownLocale };

export function isOrderSample(value: unknown): value is OrderSample {
  return (
    !!value &&
    typeof value === "object" &&
    "status" in value &&
    ORDER_EMAIL_STATUS_OPTIONS.some((status) => status === value.status) &&
    "locale" in value &&
    LOCALE_DEFINITIONS.some((item) => item.url === value.locale)
  );
}

export function renderOrderMail(
  settings: SiteSettings,
  locale: string,
  order: {
    status: string;
    orderNumber: string;
    trackingNumber?: string;
    carrier?: string;
  },
) {
  const template = getOrderEmailTemplate(order.status, locale);
  if (!template) return null;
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
      siteUrl: settings.url,
      tagline: settings.tagline,
      locale,
    }),
    text: htmlToPlainText(rendered.body),
  };
}

const testPrefix = {
  cn: "[测试]",
  en: "[Test]",
  jp: "[テスト]",
  kr: "[테스트]",
};

export function renderOrderSample(settings: SiteSettings, sample: OrderSample) {
  const mail = renderOrderMail(settings, sample.locale, {
    status: sample.status,
    orderNumber: "DEMO-10086",
    trackingNumber: "TEST123456789",
    carrier: "Example Express",
  });
  if (!mail) throw new Error("Missing order template");
  return { ...mail, subject: `${testPrefix[sample.locale]} ${mail.subject}` };
}
