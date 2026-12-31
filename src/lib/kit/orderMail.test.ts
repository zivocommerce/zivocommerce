import { expect, it } from "vitest";
import { mergeSiteSettingsFromConfig } from "@/config/siteSettings";
import { ORDER_EMAIL_STATUS_OPTIONS } from "@/config/emailModule";
import { LOCALE_DEFINITIONS } from "./localeConfig";
import { isOrderSample, renderOrderSample, renderOrderMail } from "./orderMail";

const settings = mergeSiteSettingsFromConfig({
  "site.name": "Example",
  "site.names": JSON.stringify({ zh: "示例店铺" }),
  "site.url": "https://shop.example",
});
it.each(LOCALE_DEFINITIONS)(
  "uses the live order layout for $url previews",
  ({ url: locale }) => {
    for (const status of ORDER_EMAIL_STATUS_OPTIONS) {
      const sample = { status, locale };
      expect(isOrderSample(sample)).toBe(true);
      const preview = renderOrderSample(settings, sample);
      const actual = renderOrderMail(settings, locale, {
        status,
        orderNumber: "DEMO-10086",
        trackingNumber: "TEST123456789",
        carrier: "Example Express",
      })!;
      expect(preview.html).toBe(actual.html);
      expect(preview.text).toBe(actual.text);
      expect(preview.subject).toMatch(/^\[.+?\] /);
      expect(preview.subject.endsWith(actual.subject)).toBe(true);
      expect(preview.html.includes("TEST123456789")).toBe(
        status.endsWith("SHIPPED"),
      );
      if (locale === "cn") expect(preview.subject).toContain("[测试]");
    }
  },
);
it("rejects unsupported sample inputs", () => {
  for (const value of [
    null,
    false,
    "SHIPPED",
    {},
    { status: "constructor", locale: "en" },
    { status: "SHIPPED", locale: "xx" },
  ])
    expect(isOrderSample(value)).toBe(false);
});
