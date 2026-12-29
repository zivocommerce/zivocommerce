import { describe, expect, it } from "vitest";
import {
  buildHomeProductShelves,
  compareHomeProductMerch,
  isHomeProductOnSale,
} from "./homeProductShelves";

function product(
  slug: string,
  extras: {
    sortOrder?: number;
    stock?: number;
    price?: number;
    salePrice?: number;
  } = {},
) {
  return {
    slug,
    price: extras.price ?? 100,
    salePrice: extras.salePrice,
    stock: extras.stock ?? 5,
    sortOrder: extras.sortOrder ?? 0,
  };
}

describe("isHomeProductOnSale", () => {
  it("requires a sale price below list price", () => {
    expect(isHomeProductOnSale(product("a", { salePrice: 80 }))).toBe(true);
    expect(isHomeProductOnSale(product("a", { salePrice: 100 }))).toBe(false);
    expect(isHomeProductOnSale(product("a"))).toBe(false);
  });
});

describe("compareHomeProductMerch", () => {
  it("ranks in-stock and higher sortOrder first", () => {
    const ranked = [
      product("oos", { sortOrder: 99, stock: 0 }),
      product("low", { sortOrder: 1, stock: 3 }),
      product("high", { sortOrder: 50, stock: 1 }),
    ].sort(compareHomeProductMerch);
    expect(ranked.map((item) => item.slug)).toEqual(["high", "low", "oos"]);
  });
});

describe("buildHomeProductShelves", () => {
  it("uses sortOrder for the featured rail when nothing is on sale", () => {
    const { featured, sale } = buildHomeProductShelves(
      [
        product("b", { sortOrder: 10 }),
        product("a", { sortOrder: 30 }),
        product("c", { sortOrder: 20 }),
      ],
      { featuredLimit: 2 },
    );
    expect(featured.map((item) => item.slug)).toEqual(["a", "c"]);
    expect(sale).toEqual([]);
  });

  it("hides the sale rail when fewer than two items are discounted", () => {
    const { featured, sale } = buildHomeProductShelves([
      product("deal", { sortOrder: 5, salePrice: 70 }),
      product("full", { sortOrder: 1 }),
    ]);
    expect(sale).toEqual([]);
    expect(featured.map((item) => item.slug)).toEqual(["deal", "full"]);
  });

  it("splits sale items out of featured when the sale rail can show", () => {
    const { featured, sale } = buildHomeProductShelves(
      [
        product("sale-a", { sortOrder: 99, salePrice: 80 }),
        product("sale-b", { sortOrder: 90, salePrice: 70 }),
        product("keep", { sortOrder: 10 }),
        product("also", { sortOrder: 20 }),
      ],
      { featuredLimit: 8, saleMin: 2 },
    );
    expect(sale.map((item) => item.slug)).toEqual(["sale-a", "sale-b"]);
    expect(featured.map((item) => item.slug)).toEqual(["also", "keep"]);
  });

  it("keeps the featured rail when every published product is on sale", () => {
    const { featured, sale } = buildHomeProductShelves(
      [
        product("a", { sortOrder: 2, salePrice: 50 }),
        product("b", { sortOrder: 1, salePrice: 40 }),
      ],
      { saleMin: 2 },
    );
    expect(featured.map((item) => item.slug)).toEqual(["a", "b"]);
    expect(sale.map((item) => item.slug)).toEqual(["a", "b"]);
  });
});
