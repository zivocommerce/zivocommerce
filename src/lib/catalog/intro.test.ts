import { describe, expect, it } from "vitest";
import { firstCatalogParagraph, splitCatalogParagraphs } from "./intro";

describe("splitCatalogParagraphs", () => {
  it("splits on blank lines and ignores empty parts", () => {
    expect(
      splitCatalogParagraphs("First paragraph.\n\nSecond paragraph.\n\n"),
    ).toEqual(["First paragraph.", "Second paragraph."]);
  });

  it("keeps a single block as one paragraph", () => {
    expect(splitCatalogParagraphs("Just one line.")).toEqual([
      "Just one line.",
    ]);
  });
});

describe("firstCatalogParagraph", () => {
  it("returns the first paragraph for compact cards", () => {
    expect(
      firstCatalogParagraph(
        "Sample products fill the first paragraph. A second sentence stays with it.",
      ),
    ).toBe(
      "Sample products fill the first paragraph. A second sentence stays with it.",
    );
  });

  it("returns only the first block when blank lines separate paragraphs", () => {
    expect(
      firstCatalogParagraph(
        "First paragraph with detail.\n\nSecond paragraph stays hidden.",
      ),
    ).toBe("First paragraph with detail.");
  });

  it("keeps a single CJK paragraph intact", () => {
    expect(
      firstCatalogParagraph("示例商品都在這裡。第二句也留在同一段。"),
    ).toBe("示例商品都在這裡。第二句也留在同一段。");
  });
});
