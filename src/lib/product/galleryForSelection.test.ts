import { describe, expect, it } from "vitest";
import { galleryForSelection } from "./galleryForSelection";

describe("galleryForSelection", () => {
  it("uses the product gallery for a single-SKU product", () => {
    expect(
      galleryForSelection(
        ["https://cdn.example/cover.jpg"],
        [
          "https://cdn.example/cover.jpg",
          "https://cdn.example/side.jpg",
          "https://cdn.example/back.jpg",
        ],
      ),
    ).toEqual([
      "https://cdn.example/cover.jpg",
      "https://cdn.example/side.jpg",
      "https://cdn.example/back.jpg",
    ]);
  });

  it("shows only the selected variant photos when asked to follow the variant", () => {
    expect(
      galleryForSelection(
        ["https://cdn.example/sample-product.jpg"],
        ["https://cdn.example/cover.jpg", "https://cdn.example/side.jpg"],
        true,
      ),
    ).toEqual(["https://cdn.example/sample-product.jpg"]);
  });

  it("uses the product gallery when the variant has no photo", () => {
    expect(
      galleryForSelection(
        [],
        ["https://cdn.example/cover.jpg", "https://cdn.example/cover.jpg"],
        true,
      ),
    ).toEqual(["https://cdn.example/cover.jpg"]);
  });
});
