import { expect, it } from "vitest";
import { mergeSiteSettingsFromConfig } from "@/config/siteSettings";
import { renderAuthTemplate } from "./authTemplate";

const settings = mergeSiteSettingsFromConfig({
  "site.name": "Sample Shop",
  "site.names": JSON.stringify({ zh: "示例商店", ja: "<b>{{test}}</b>" }),
});
it("uses the storefront language and retains the native link", () => {
  const html = renderAuthTemplate(settings, "cn", "verification");
  expect(html).toContain("{{!subject: 示例商店 · 请确认邮箱}}");
  expect(html).toContain('href="{{confirmationUrl}}"');
  expect(renderAuthTemplate(settings, "kr", "resetPassword")).toContain(
    "Sample Shop",
  );
  expect(renderAuthTemplate(settings, "en", "resetPassword")).toContain(
    'href="{{resetUrl}}"',
  );
});
it("escapes store markup and uses inactive preview links", () => {
  const html = renderAuthTemplate(settings, "jp", "verification", true);
  expect(html).not.toContain("<b>");
  expect(html).not.toContain("{{");
  expect(html).toContain("example.invalid");
});

it("keeps long verification tokens out of the visible HTML", () => {
  const html = renderAuthTemplate(settings, "en", "verification");
  expect(html.match(/href="{{confirmationUrl}}"/g)).toHaveLength(2);
  expect(html).not.toContain(">{{confirmationUrl}}<");
  for (const color of ["#f1eee8", "#ffffff", "#4b5a65", "#faf9f7"]) {
    expect(html).toContain(`bgcolor="${color}"`);
  }
});
