import { expect, it } from "vitest";
import {
  htmlToPlainText,
  renderAdminEmailHtml,
  getEmailTemplate,
} from "./emailTemplate";
import {
  getOrderEmailTemplate,
  renderOrderEmailTemplate,
} from "./orderEmailTemplates";

const brand = {
  siteName: "A & B",
  tagline: "<style>x</style>",
  siteUrl: "https://example.com/?a=1&b=2",
  locale: "zh",
};
const forbidden = /<style|\sstyle\s*=|<script|<svg/i;

it("renders plain input as text with or without branding", () => {
  const text = "你好\r\n<svg>";
  const plain = "<p>你好<br>&lt;svg&gt;</p>";
  expect(renderAdminEmailHtml(text, null)).toBe(plain);
  const html = renderAdminEmailHtml(text, brand);
  expect(html).toContain(plain);
  expect(html).toContain("A &amp; B");
  expect(html).toContain(
    'href="https://example.com/?a=1&amp;b=2">打开商店网站',
  );
  expect(html).not.toMatch(forbidden);
});

it.each([
  "javascript:alert(1)",
  "data:text/html,x",
  "/relative",
  "https://user@example.com",
])("omits unsafe store link %s", (siteUrl) => {
  expect(renderAdminEmailHtml("hello", { ...brand, siteUrl })).not.toContain(
    "href=",
  );
});

it("escapes order fields once without reinterpreting placeholders", () => {
  const mail = renderOrderEmailTemplate(
    getOrderEmailTemplate("SHIPPED", "en")!,
    {
      siteName: "Shop",
      orderNumber: "<svg>{siteName}$&",
      trackingNumber: "A&B",
      carrier: "<script>",
      items: [{ name: "<style>", quantity: 2, unitPrice: 5, subtotal: 10 }],
    },
  );
  const html = getEmailTemplate(mail.body, brand);
  expect(html).not.toMatch(forbidden);
  expect(html).toContain("&lt;svg&gt;{siteName}$&amp;");
  expect(html).toContain("A&amp;B");
  expect(html).toContain("&lt;script&gt;");
  expect(html).toContain("<td>&lt;style&gt;</td>");
});

it.each(["en", "cn", "jp", "kr"])(
  "renders all order notices in HTML and text for %s",
  (locale) => {
    for (const status of [
      "PROCESSING",
      "SHIPPED",
      "PARTIALLY_SHIPPED",
      "DELIVERED",
      "CANCELLED",
    ]) {
      const template = getOrderEmailTemplate(status, locale)!;
      const mail = renderOrderEmailTemplate(template, {
        siteName: "A&B",
        orderNumber: "X&lt;1",
        trackingNumber: "T&2",
        carrier: "Express",
        locale,
      });
      const html = getEmailTemplate(mail.body, { ...brand, locale });
      const text = htmlToPlainText(mail.body);
      expect(html).not.toMatch(forbidden);
      expect(html).not.toMatch(/\{\w+\}/);
      expect(text).toContain("X&lt;1");
      expect(text).toContain("A&B");
      expect(text.includes("T&2")).toBe(status.endsWith("SHIPPED"));
    }
  },
);
