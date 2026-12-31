import { expect, it } from "vitest";
import { mergeSiteSettingsFromConfig } from "@/config/siteSettings";
import { ORDER_EMAIL_STATUS_OPTIONS } from "@/config/emailModule";
import { LOCALE_DEFINITIONS } from "./localeConfig";
import { renderOrderMail } from "./orderMail";

const settings = mergeSiteSettingsFromConfig({
  "site.name": "Example",
  "site.names": JSON.stringify({ zh: "示例店铺" }),
  "site.url": "https://shop.example",
});
it.each(LOCALE_DEFINITIONS)(
  "renders order notifications for $url without layout attributes",
  ({ url: locale }) => {
    for (const status of ORDER_EMAIL_STATUS_OPTIONS) {
      const mail = renderOrderMail(settings, locale, {
        status,
        orderNumber: "123",
        currency: "JPY",
        items: [
          {
            name: { en: "Camera", zh: "相机" },
            quantity: 2,
            unitPrice: 150,
            subtotal: 300,
          },
        ],
        trackingNumber: "TRACK123",
        carrier: "Express",
      })!;
      expect(mail.html).toContain("<p><strong>");
      expect(mail.html).toContain("<table>");
      expect(mail.html).toMatch(/JPY\s*300<\/td>/);
      if (locale === "cn") {
        expect(mail.html).toContain("<th>单价</th>");
        expect(mail.text).toContain("相机");
      }
      expect(mail.html).not.toMatch(/<(?!a href=")[a-z0-9]+\s/i);
      expect(mail.html.includes("TRACK123")).toBe(status.endsWith("SHIPPED"));
      expect(mail.text.includes("Express")).toBe(status.endsWith("SHIPPED"));
      if (locale === "cn" && status === "SHIPPED")
        expect(mail.html).toContain("<strong>已发货</strong>");
    }
  },
);
