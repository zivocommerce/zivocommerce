import { describe, expect, it } from "vitest";
import {
  isExternalFulfillment,
  normalizeFulfillmentType,
  externalLinkInputIssue,
  sanitizeExternalLink,
  stripExternalLinkSchemes,
} from "./fulfillment";

describe("fulfillment", () => {
  it("normalizes external type", () => {
    expect(normalizeFulfillmentType("EXTERNAL")).toBe("EXTERNAL");
    expect(isExternalFulfillment("external")).toBe(true);
  });

  it("strips repeated http(s) prefixes from the input rest", () => {
    expect(stripExternalLinkSchemes("https://s.click.taobao.com/abc")).toBe(
      "s.click.taobao.com/abc",
    );
    expect(stripExternalLinkSchemes("HTTPS://https://example.com/item")).toBe(
      "example.com/item",
    );
    expect(stripExternalLinkSchemes("  http://example.com  ")).toBe(
      "example.com",
    );
    expect(stripExternalLinkSchemes("example.com/buy")).toBe("example.com/buy");
  });

  it("accepts only http(s) purchase links", () => {
    expect(sanitizeExternalLink("https://s.click.taobao.com/abc")).toBe(
      "https://s.click.taobao.com/abc",
    );
    expect(sanitizeExternalLink("s.click.taobao.com/abc")).toBe(
      "https://s.click.taobao.com/abc",
    );
    expect(sanitizeExternalLink("http://example.com/item")).toBe(
      "http://example.com/item",
    );
    expect(sanitizeExternalLink("http://example.com:8080/item")).toBe(
      "http://example.com:8080/item",
    );
    expect(sanitizeExternalLink("example.com:8080/item")).toBe(
      "https://example.com:8080/item",
    );
    expect(sanitizeExternalLink("javascript:alert(1)")).toBeNull();
    expect(sanitizeExternalLink("/local-path")).toBeNull();
    expect(sanitizeExternalLink("")).toBeNull();
    expect(sanitizeExternalLink("https://")).toBeNull();
  });

  it("classifies empty vs invalid purchase-link input", () => {
    expect(externalLinkInputIssue("")).toBe("empty");
    expect(externalLinkInputIssue("https://")).toBe("empty");
    expect(externalLinkInputIssue("not a url")).toBe("invalid");
    expect(externalLinkInputIssue("s.click.taobao.com/a")).toBeNull();
  });
});
