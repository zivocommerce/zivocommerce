import { describe, expect, it } from "vitest";
import { absoluteDocumentTitle } from "@/lib/seo";

describe("absoluteDocumentTitle", () => {
  it("appends the site name once", () => {
    expect(absoluteDocumentTitle("Sample Product", "Sample Shop")).toBe(
      "Sample Product | Sample Shop",
    );
  });

  it("does not duplicate a site name already in the SEO title", () => {
    expect(
      absoluteDocumentTitle("Sample Product | Sample Shop", "Sample Shop"),
    ).toBe("Sample Product | Sample Shop");
  });

  it("falls back to the site name when the page title is empty", () => {
    expect(absoluteDocumentTitle("  ", "Sample Shop")).toBe("Sample Shop");
  });
});
