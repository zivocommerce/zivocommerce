import { describe, expect, it } from "vitest";
import { getCdnImageUrl } from "@/utils/cdn";

describe("getCdnImageUrl", () => {
  it("returns an inline placeholder when there is no image key", () => {
    const url = getCdnImageUrl(undefined, 'Sample Product <"A&B">', {
      width: 400,
      height: 400,
    });
    expect(url.startsWith("data:image/svg+xml,")).toBe(true);
    const svg = decodeURIComponent(url.slice("data:image/svg+xml,".length));
    expect(svg).toContain('viewBox="0 0 400 400"');
    expect(svg).toContain(
      'aria-label="Sample Product &lt;&quot;A&amp;B&quot;&gt;"',
    );
  });

  it("passes absolute URLs through", () => {
    expect(getCdnImageUrl("https://example.com/a.jpg")).toBe(
      "https://example.com/a.jpg",
    );
  });

  it("keeps an already public media path", () => {
    expect(
      getCdnImageUrl("/media/zivo-gallery/makers/mark.png", "Sample Brand"),
    ).toBe("/media/zivo-gallery/makers/mark.png");
  });
});
