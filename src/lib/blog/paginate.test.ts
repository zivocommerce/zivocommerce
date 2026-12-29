import { describe, expect, it } from "vitest";
import { paginateItems, parsePageParam } from "./paginate";

describe("parsePageParam", () => {
  it("defaults to page 1", () => {
    expect(parsePageParam(undefined)).toBe(1);
    expect(parsePageParam("abc")).toBe(1);
    expect(parsePageParam("0")).toBe(1);
  });

  it("reads a positive integer", () => {
    expect(parsePageParam("3")).toBe(3);
    expect(parsePageParam(["2"])).toBe(2);
  });
});

describe("paginateItems", () => {
  it("slices the requested page and clamps overflow", () => {
    const items = [1, 2, 3, 4, 5];
    expect(paginateItems(items, 2, 2)).toEqual({
      items: [3, 4],
      currentPage: 2,
      totalItems: 5,
      itemsPerPage: 2,
    });
    expect(paginateItems(items, 99, 2).currentPage).toBe(3);
    expect(paginateItems([], 2, 9)).toEqual({
      items: [],
      currentPage: 1,
      totalItems: 0,
      itemsPerPage: 9,
    });
  });
});
