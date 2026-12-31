import { describe, expect, it } from "vitest";
import { resolveBlogPostImportFields } from "./blogPostImportUpdate";

const current = {
  excerpt: "Stored excerpt",
  coverImageKey: "old-cover.jpg",
  seoTitle: "Stored SEO",
  seoDescription: "Stored description",
  isPublished: true,
  publishedAt: "2026-01-02T00:00:00.000Z",
  tags: ["Notes"],
};

describe("resolveBlogPostImportFields", () => {
  it("rewrites pack fields and keeps omitted store values on update", () => {
    const resolved = resolveBlogPostImportFields({
      alreadyExists: true,
      post: { excerpt: "Pack excerpt" },
      current,
      now: "2026-12-31T00:00:00.000Z",
    });
    expect(resolved).toEqual({
      excerpt: "Pack excerpt",
      tags: ["Notes"],
      isPublished: true,
      publishedAt: "2026-01-02T00:00:00.000Z",
      seoTitle: "Stored SEO",
      seoDescription: "Stored description",
      coverImageKey: "old-cover.jpg",
    });
  });

  it("replaces the cover when the pack uploads a new one", () => {
    const resolved = resolveBlogPostImportFields({
      alreadyExists: true,
      post: { isPublished: false, tags: ["Official"] },
      current,
      coverImageKey: "new-cover.jpg",
    });
    expect(resolved.coverImageKey).toBe("new-cover.jpg");
    expect(resolved.tags).toEqual(["Official"]);
    expect(resolved.isPublished).toBe(false);
    expect(resolved.publishedAt).toBe("2026-01-02T00:00:00.000Z");
  });
});
