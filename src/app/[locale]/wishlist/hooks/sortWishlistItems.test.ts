import { describe, expect, it } from "vitest";
import { sortWishlistValidFirst } from "./sortWishlistItems";

describe("sortWishlistValidFirst", () => {
  it("keeps valid items ahead of unpublished or missing products", () => {
    expect(
      sortWishlistValidFirst([
        { id: "gone", isInvalid: true },
        { id: "ok", isInvalid: false },
        { id: "also-ok" },
        { id: "dead", isInvalid: true },
      ]).map((item) => item.id),
    ).toEqual(["ok", "also-ok", "gone", "dead"]);
  });
});
