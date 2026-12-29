import { describe, expect, it } from "vitest";
import {
  menuLinkPath,
  normalizeMenuTree,
  parseHeaderMenu,
  resolveStorefrontNav,
  type MenuNode,
} from "./headerMenu";

const tree: MenuNode[] = [
  {
    id: "home",
    label: "Home",
    imageKey: null,
    link: { type: "home" },
    children: [],
  },
  {
    id: "shop",
    label: "Shop",
    imageKey: null,
    link: { type: "products" },
    children: [
      {
        id: "sample-brand",
        label: "Sample Brand",
        imageKey: "brands/sample-brand.png",
        link: { type: "brand", slug: "sample-brand" },
        children: [
          {
            id: "ignored",
            label: "Deeper",
            imageKey: null,
            link: { type: "tag", slug: "sample-tag" },
            children: [],
          },
        ],
      },
      {
        id: "sample-brand-b",
        label: "Sample Brand B",
        imageKey: null,
        link: { type: "brand", slug: "sample-brand-b" },
        children: [],
      },
    ],
  },
  {
    id: "info",
    label: "Info",
    imageKey: null,
    link: { type: "post", slug: "about" },
    children: [
      {
        id: "shipping",
        label: "Shipping",
        imageKey: null,
        link: { type: "url", path: "shipping" },
        children: [],
      },
    ],
  },
];

describe("menuLinkPath", () => {
  it("builds catalog paths and refuses off-site urls", () => {
    expect(menuLinkPath({ type: "tag", slug: "sample-tag" })).toBe(
      "/tags/sample-tag",
    );
    expect(menuLinkPath({ type: "product", slug: "sample-product" })).toBe(
      "/product/sample-product",
    );
    expect(menuLinkPath({ type: "url", path: "shipping" })).toBe("/shipping");
    expect(menuLinkPath({ type: "url", path: "https://example.com" })).toBe("");
    expect(
      menuLinkPath({
        type: "external",
        url: "https://example.com/sample-product",
      }),
    ).toBe("https://example.com/sample-product");
    expect(menuLinkPath({ type: "external", url: "javascript:alert(1)" })).toBe(
      "",
    );
    expect(menuLinkPath({ type: "tag", slug: "" })).toBe("");
  });
});

describe("parseHeaderMenu", () => {
  it("keeps nested items", () => {
    expect(parseHeaderMenu(tree)?.[1]?.children[0]?.children).toHaveLength(1);
  });

  it("rejects a wrapped items object", () => {
    expect(parseHeaderMenu({ items: tree })).toBeNull();
  });

  it("rejects a bad link and a duplicate id", () => {
    expect(
      parseHeaderMenu([
        {
          id: "x",
          label: "X",
          imageKey: null,
          link: { type: "folder" },
          children: [],
        },
      ]),
    ).toBeNull();
    expect(
      parseHeaderMenu([{ ...tree[0] }, { ...tree[0], label: "Again" }]),
    ).toBeNull();
  });
});

describe("normalizeMenuTree", () => {
  it("requires text and a chosen target", () => {
    expect(normalizeMenuTree([{ ...tree[0], label: "  " }]).ok).toBe(false);
    const missing = normalizeMenuTree([
      {
        id: "tags",
        label: "Sample Tag",
        imageKey: null,
        link: { type: "tag", slug: "" },
        children: [],
      },
    ]);
    expect(missing.ok).toBe(false);
    if (!missing.ok) expect(missing.error).toBe("needTarget");
  });
});

describe("resolveStorefrontNav", () => {
  const nav = resolveStorefrontNav(tree, (key) => `https://cdn/${key}`);

  it("uses the picture row when a second-level item has an image", () => {
    expect(nav[1]?.brandMenu).toEqual([
      {
        path: "/brands/sample-brand",
        label: "Sample Brand",
        logo: "https://cdn/brands/sample-brand.png",
      },
      {
        path: "/brands/sample-brand-b",
        label: "Sample Brand B",
        logo: null,
      },
    ]);
    expect(nav[1]?.submenu).toBeUndefined();
    expect(nav[1]?.brandMenu?.[0]).not.toHaveProperty("children");
  });

  it("uses a text submenu when no second-level item has an image", () => {
    expect(nav[2]?.submenu).toEqual([{ path: "/shipping", label: "Shipping" }]);
    expect(nav[2]?.brandMenu).toBeUndefined();
  });

  it("drops items that have no label", () => {
    expect(resolveStorefrontNav([{ ...tree[0], label: " " }])).toEqual([]);
  });
});

describe("promotion menu links", () => {
  const offer: MenuNode = {
    ...tree[0],
    id: "sale",
    label: "Sale",
    link: { type: "promotion", promotionId: "abc" },
  };
  it("keeps the ID through save and resolves the latest slug on both levels", () => {
    const items = [
      offer,
      { ...tree[0], children: [{ ...offer, id: "child" }] },
    ];
    expect(normalizeMenuTree(items)).toEqual({ ok: true, nodes: items });
    expect(parseHeaderMenu(JSON.stringify(items))).toEqual(items);
    for (const slug of ["special-offers", "new-sale"]) {
      const nav = resolveStorefrontNav(
        items,
        undefined,
        new Map([["abc", slug]]),
      );
      expect(nav[0].path).toBe("/promotions/" + slug);
      expect(nav[1].submenu?.[0].path).toBe(nav[0].path);
    }
    expect(resolveStorefrontNav(items)).toEqual([{ label: "Home", path: "/" }]);
  });
  it("requires a selected campaign", () => {
    expect(
      normalizeMenuTree([
        { ...offer, link: { type: "promotion", promotionId: "" } },
      ]),
    ).toEqual({ ok: false, error: "needTarget" });
  });
});
