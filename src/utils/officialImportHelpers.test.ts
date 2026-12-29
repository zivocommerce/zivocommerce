import { describe, expect, it } from "vitest";
import {
  officialExternalVariantsHaveLinks,
  officialProductFulfillmentType,
  officialProductNeedsExternalLinks,
  officialVariantExternalLink,
  appendContentHash,
  buildOfficialBlogCategoryImageFileName,
  buildOfficialBlogImageFileName,
  assertOfficialImageKey,
  collectBlogPostImageFilenames,
  collectDetailContentImageFilenames,
  collectHtmlImageFilenames,
  isAcceptableOfficialImageType,
  isPackLocalImageSrc,
  missingImageNames,
  officialImageContentType,
  isBlogPostImageForSlug,
  isDuplicateRecordError,
  mapFilenamesToStorageKeys,
  resolveProductImageKind,
  findBrandLogoFile,
  readBrandCategoryNames,
  resolveShippingTemplateId,
  rewriteHtmlImageSrcs,
  shortFileContentHash,
  variantImageFilenamesFromJson,
} from "./officialImportHelpers";

describe("findBrandLogoFile", () => {
  const files = [
    { name: "other.png" },
    { name: "sample-brand-logo.png" },
    { name: "banner.jpg" },
  ];

  it("uses the pack logo filename when it is present", () => {
    expect(
      findBrandLogoFile(files, "sample-brand-logo.png", "sample-brand"),
    ).toEqual({
      file: files[1],
    });
  });

  it("reports a named pack logo that is missing from the folder", () => {
    expect(
      findBrandLogoFile(files, "missing-logo.png", "sample-brand"),
    ).toEqual({
      missingName: "missing-logo.png",
    });
  });

  it("falls back to {slug}-logo then the first image", () => {
    expect(findBrandLogoFile(files, undefined, "sample-brand")).toEqual({
      file: files[1],
    });
    expect(findBrandLogoFile(files, "", "unknown")).toEqual({
      file: files[0],
    });
  });
});

describe("readBrandCategoryNames", () => {
  it("reads a list of English brand-category names", () => {
    expect(
      readBrandCategoryNames([" Sample Category ", "Sample Category"]),
    ).toEqual({
      names: ["Sample Category"],
      invalid: false,
    });
  });

  it("accepts one name as a string and treats omission as none", () => {
    expect(readBrandCategoryNames("Sample Category B")).toEqual({
      names: ["Sample Category B"],
      invalid: false,
    });
    expect(readBrandCategoryNames(undefined)).toEqual({
      names: [],
      invalid: false,
    });
  });

  it("rejects empty names and non-strings", () => {
    expect(readBrandCategoryNames(["", "Sample Category"])).toEqual({
      names: [],
      invalid: true,
    });
    expect(readBrandCategoryNames({ en: "Sample Category" })).toEqual({
      names: [],
      invalid: true,
    });
  });
});

describe("resolveProductImageKind", () => {
  it("classifies gallery, detail, and variant folders", () => {
    expect(
      resolveProductImageKind("productData/sample-product/img/01.jpg"),
    ).toBe("img");
    expect(
      resolveProductImageKind("productData/sample-product/detail/body.jpg"),
    ).toBe("detail");
    expect(
      resolveProductImageKind(
        "productData/sample-product/variants/sample-product.jpg",
      ),
    ).toBe("variants");
    expect(
      resolveProductImageKind(
        "productData/sample-product/variant/sample-variant.jpg",
      ),
    ).toBe("variants");
  });

  it("ignores other nested folders", () => {
    expect(
      resolveProductImageKind("productData/sample-product/other/01.jpg"),
    ).toBeNull();
  });
});

describe("variantImageFilenamesFromJson", () => {
  it("reads the images array", () => {
    expect(
      variantImageFilenamesFromJson({
        images: ["sample-product.jpg", "variants/sample-variant.jpg"],
      }),
    ).toEqual(["sample-product.jpg", "sample-variant.jpg"]);
    expect(
      variantImageFilenamesFromJson({
        images: undefined,
      }),
    ).toEqual([]);
  });
});

describe("mapFilenamesToStorageKeys", () => {
  it("maps local filenames to uploaded storage keys", () => {
    const keys = mapFilenamesToStorageKeys(
      ["sample-product.jpg", "missing.jpg"],
      new Map([
        ["sample-product.jpg", "zivo-gallery/shelfitems/sample-product.jpg"],
      ]),
    );
    expect(keys).toEqual(["zivo-gallery/shelfitems/sample-product.jpg"]);
  });
});

describe("blog post official images", () => {
  it("collects unique img src filenames from HTML", () => {
    expect(
      collectHtmlImageFilenames(
        '<p>x</p><img src="a.jpg" alt="a"><img src="./img/a.jpg"><img src="b.png">',
      ),
    ).toEqual(["a.jpg", "b.png"]);
  });

  it("puts cover first and includes body images", () => {
    expect(
      collectBlogPostImageFilenames(
        "cover.jpg",
        '<img src="cover.jpg"><img src="body.jpg">',
      ),
    ).toEqual(["cover.jpg", "body.jpg"]);
  });

  it("builds language-scoped storage names", () => {
    expect(
      buildOfficialBlogImageFileName(
        "sample-post",
        "zh-TW",
        "zivo-blog-setup-guide-cover.jpg",
      ),
    ).toBe("sample-post-zh-TW-zivo-blog-setup-guide-cover.jpg");
  });

  it("keeps theme-specific category cover names so CDN keys do not collide", () => {
    expect(
      buildOfficialBlogCategoryImageFileName(
        "official",
        "zivo-blog-category-official.jpg",
      ),
    ).toBe("official-zivo-blog-category-official.jpg");
    expect(
      buildOfficialBlogCategoryImageFileName(
        "official",
        "alt-theme-blog-category-official.jpg",
      ),
    ).toBe("official-alt-theme-blog-category-official.jpg");
  });

  it("appends a short hash without losing the extension", () => {
    expect(appendContentHash("official-cover.jpg", "a1b2c3d4")).toBe(
      "official-cover-a1b2c3d4.jpg",
    );
  });

  it("hashes file bytes so swapped images differ", async () => {
    const a = await shortFileContentHash(new Blob(["old-bytes"]));
    const b = await shortFileContentHash(new Blob(["new-bytes"]));
    expect(a).toHaveLength(8);
    expect(a).not.toBe(b);
    expect(await shortFileContentHash(new Blob(["old-bytes"]))).toBe(a);
  });

  it("matches images only under the post slug img folder", () => {
    expect(
      isBlogPostImageForSlug(
        "blogPosts/sample-post/img/cover.jpg",
        "sample-post",
      ),
    ).toBe(true);
    expect(
      isBlogPostImageForSlug(
        "blogPosts/other-post/img/cover.jpg",
        "sample-post",
      ),
    ).toBe(false);
  });

  it("rewrites body img src to storage keys", () => {
    const html = rewriteHtmlImageSrcs(
      '<p>x</p><img src="body.jpg" alt="sample">',
      new Map([["body.jpg", "zivo-gallery/notes/body.jpg"]]),
    );
    expect(html).toContain('src="zivo-gallery/notes/body.jpg"');
  });
});

describe("resolveShippingTemplateId", () => {
  const templates = new Map([
    ["Worldwide flat rate $20", "tpl-en"],
    ["US lane", "tpl-us"],
  ]);

  it("uses only an explicit product template name", () => {
    expect(resolveShippingTemplateId("US lane", templates)).toBe("tpl-us");
  });

  it("does not guess when the product omits a template name", () => {
    expect(resolveShippingTemplateId(undefined, templates)).toBeUndefined();
  });
});

describe("official product fulfillment fields", () => {
  it("defaults omitted type to PHYSICAL", () => {
    expect(officialProductFulfillmentType(undefined)).toBe("PHYSICAL");
    expect(officialProductFulfillmentType("DIGITAL")).toBe("DIGITAL");
    expect(officialProductFulfillmentType("EXTERNAL")).toBe("EXTERNAL");
  });

  it("requires http(s) links on every EXTERNAL variant", () => {
    expect(officialProductNeedsExternalLinks("EXTERNAL")).toBe(true);
    expect(
      officialExternalVariantsHaveLinks([
        { externalLink: "https://s.click.taobao.com/a" },
      ]),
    ).toBe(true);
    expect(
      officialExternalVariantsHaveLinks([
        { externalLink: "javascript:alert(1)" },
      ]),
    ).toBe(false);
    expect(officialVariantExternalLink("https://example.com/buy")).toBe(
      "https://example.com/buy",
    );
  });
});

describe("official image commit checks", () => {
  it("treats remote and storage srcs as already resolved", () => {
    expect(isPackLocalImageSrc("https://cdn.example/a.jpg")).toBe(false);
    expect(isPackLocalImageSrc("zivo-gallery/shelfitems/a.jpg")).toBe(false);
    expect(isPackLocalImageSrc("detail/body.jpg")).toBe(true);
  });

  it("collects only local detail images", () => {
    expect(
      collectDetailContentImageFilenames({
        en: '<img src="body.jpg"><img src="https://cdn.example/skip.png">',
        "zh-TW": '<img src="./detail/body.jpg"><img src="side.webp">',
      }),
    ).toEqual(["body.jpg", "side.webp"]);
  });

  it("lists referenced images that are not in the folder", () => {
    expect(
      missingImageNames(
        ["sample-product.jpg", "missing.png", "sample-product.jpg"],
        ["sample-product.jpg", "cover.jpg"],
      ),
    ).toEqual(["missing.png"]);
  });

  it("infers an image content type when the browser leaves it blank", () => {
    expect(officialImageContentType("Hero.PNG", "")).toBe("image/png");
    expect(
      officialImageContentType("logo.svg", "application/octet-stream"),
    ).toBe("image/svg+xml");
    expect(officialImageContentType("photo.jpg", "image/jpeg")).toBe(
      "image/jpeg",
    );
  });

  it("rejects a stored object that is not an image", () => {
    expect(isAcceptableOfficialImageType(undefined)).toBe(true);
    expect(isAcceptableOfficialImageType("image/webp")).toBe(true);
    expect(isAcceptableOfficialImageType("application/octet-stream")).toBe(
      false,
    );
  });

  it("requires a public zivo-gallery key", () => {
    expect(assertOfficialImageKey(" zivo-gallery/shelfitems/a.jpg ")).toBe(
      "zivo-gallery/shelfitems/a.jpg",
    );
    expect(() => assertOfficialImageKey("public/a.jpg")).toThrow(
      /public image key/,
    );
  });
});

describe("isDuplicateRecordError", () => {
  it("recognizes slug conflicts from different backend error formats", () => {
    expect(isDuplicateRecordError("Product slug already exists")).toBe(true);
    expect(
      isDuplicateRecordError({
        errors: [{ message: "The conditional request failed" }],
      }),
    ).toBe(true);
    expect(
      isDuplicateRecordError(new Error("ConditionalCheckFailedException")),
    ).toBe(true);
    expect(isDuplicateRecordError(new Error("Network timeout"))).toBe(false);
  });
});
