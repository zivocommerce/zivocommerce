import { describe, expect, it } from "vitest";
import { capNavSubmenu } from "./site";

describe("capNavSubmenu", () => {
  it("keeps a short list unchanged", () => {
    expect(capNavSubmenu(["a", "b"], 8)).toEqual({
      items: ["a", "b"],
      hasMore: false,
    });
  });

  it("keeps exactly the limit without hasMore", () => {
    const items = Array.from({ length: 8 }, (_, i) => i);
    expect(capNavSubmenu(items, 8)).toEqual({ items, hasMore: false });
  });

  it("slices past the limit and flags hasMore", () => {
    const items = Array.from({ length: 10 }, (_, i) => i);
    expect(capNavSubmenu(items, 8)).toEqual({
      items: [0, 1, 2, 3, 4, 5, 6, 7],
      hasMore: true,
    });
  });
});
