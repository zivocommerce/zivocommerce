import { describe, expect, it } from "vitest";
import { getLineAvailability } from "./cartWishlistAvailability";

describe("getLineAvailability", () => {
  it("marks missing product or variant as unavailable", () => {
    expect(getLineAvailability(undefined, { stock: 3 })).toBe("unavailable");
    expect(getLineAvailability({ isPublished: true }, undefined)).toBe(
      "unavailable",
    );
  });

  it("marks unpublished products as unavailable", () => {
    expect(getLineAvailability({ isPublished: false }, { stock: 3 })).toBe(
      "unavailable",
    );
  });

  it("marks an inactive variant as unavailable even with stock", () => {
    expect(
      getLineAvailability({ isPublished: true }, { isActive: false, stock: 2 }),
    ).toBe("unavailable");
  });

  it("marks zero stock as sold out", () => {
    expect(getLineAvailability({ isPublished: true }, { stock: 0 })).toBe(
      "soldOut",
    );
  });

  it("treats in-stock published lines as ok", () => {
    expect(getLineAvailability({ isPublished: true }, { stock: 2 })).toBe("ok");
  });
});
