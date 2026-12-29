import { describe, expect, it } from "vitest";
import {
  evaluateSiteSetupWarnings,
  isDemoOrPlaceholderSiteUrl,
  isCustomerEmailConfigured,
  siteSetupWarningHref,
} from "./siteSetupWarnings";

describe("siteSetupWarnings", () => {
  it("flags leftover live URLs when the admin host is unknown", () => {
    expect(
      isDemoOrPlaceholderSiteUrl("https://live.zivocommerce.example"),
    ).toBe(true);
    expect(
      isDemoOrPlaceholderSiteUrl("https://demo.zivocommerce.example"),
    ).toBe(true);
    expect(isDemoOrPlaceholderSiteUrl("https://your-domain.com")).toBe(true);
    expect(isDemoOrPlaceholderSiteUrl("https://shop.example.com")).toBe(false);
  });

  it("does not flag a zivocommerce live URL on that same host", () => {
    expect(
      isDemoOrPlaceholderSiteUrl(
        "https://live.zivocommerce.example",
        "live.zivocommerce.example",
      ),
    ).toBe(false);
  });

  it("does not flag a zivocommerce live URL on a sandbox host", () => {
    expect(
      isDemoOrPlaceholderSiteUrl(
        "https://live.zivocommerce.example",
        "main.d123.amplifyapp.com",
      ),
    ).toBe(false);
    expect(
      isDemoOrPlaceholderSiteUrl(
        "https://live.zivocommerce.example",
        "localhost",
      ),
    ).toBe(false);
  });

  it("flags a zivocommerce live URL leftover on a customer domain", () => {
    expect(
      isDemoOrPlaceholderSiteUrl(
        "https://live.zivocommerce.example",
        "shop.mystore.com",
      ),
    ).toBe(true);
    expect(
      isDemoOrPlaceholderSiteUrl(
        "https://demo.zivocommerce.example",
        "shop.mystore.com",
      ),
    ).toBe(true);
  });

  it("requires sender address and SMTP host for email", () => {
    expect(
      isCustomerEmailConfigured({
        emailFromAddress: "info@shop.com",
        smtpHost: "mail.shop.com",
      }),
    ).toBe(true);
    expect(
      isCustomerEmailConfigured({
        emailFromAddress: "",
        smtpHost: "mail.shop.com",
      }),
    ).toBe(false);
  });

  it("returns url and email warnings for leftover live defaults", () => {
    const warnings = evaluateSiteSetupWarnings({
      url: "https://live.zivocommerce.example",
      emailFromAddress: "",
      smtpHost: "",
    });
    expect(warnings.map((item) => item.id)).toEqual([
      "siteUrl",
      "customerEmail",
    ]);
  });

  it("clears url warning on the official live host", () => {
    const warnings = evaluateSiteSetupWarnings(
      {
        url: "https://live.zivocommerce.example",
        emailFromAddress: "",
        smtpHost: "",
      },
      { currentHost: "live.zivocommerce.example" },
    );
    expect(warnings.map((item) => item.id)).toEqual(["customerEmail"]);
  });

  it("clears url warning after a real domain is set", () => {
    const warnings = evaluateSiteSetupWarnings({
      url: "https://shop.mystore.com",
      emailFromAddress: "",
      smtpHost: "",
    });
    expect(warnings.map((item) => item.id)).toEqual(["customerEmail"]);
  });

  it("sends each setup warning to the page that can clear it", () => {
    expect(siteSetupWarningHref("siteUrl")).toBe("/admin/system/version");
    expect(siteSetupWarningHref("customerEmail")).toBe(
      "/admin/system/email-settings",
    );
  });
});
