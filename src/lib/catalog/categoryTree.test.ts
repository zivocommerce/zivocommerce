import { describe, expect, it } from "vitest";
import {
  childCategoriesOf,
  collectDescendantCategorySlugs,
} from "./categoryTree";

const CATEGORIES = [
  { slug: "sample-category", parentSlug: null },
  { slug: "sample-category-b", parentSlug: null },
  { slug: "sample-child", parentSlug: "sample-category" },
  { slug: "sample-child-b", parentSlug: "sample-category" },
  { slug: "sample-child-c", parentSlug: "sample-category-b" },
];

describe("collectDescendantCategorySlugs", () => {
  it("includes the parent and every nested child", () => {
    expect(
      collectDescendantCategorySlugs(CATEGORIES, "sample-category"),
    ).toEqual(["sample-category", "sample-child", "sample-child-b"]);
  });

  it("returns only the leaf when the slug has no children", () => {
    expect(collectDescendantCategorySlugs(CATEGORIES, "sample-child")).toEqual([
      "sample-child",
    ]);
  });
});

describe("childCategoriesOf", () => {
  it("returns direct children only", () => {
    expect(
      childCategoriesOf(CATEGORIES, "sample-category").map((c) => c.slug),
    ).toEqual(["sample-child", "sample-child-b"]);
  });
});
