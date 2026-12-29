import { expect, it, vi } from "vitest";
import { catalogDataApi } from "@/lib/catalog/gen3DataApi";
import { endedPromotionLink } from "./storefrontPromotions";
import { localizedPath } from "@/i18n/localizedPath";

vi.mock("@/lib/catalog/gen3DataApi", () => ({ catalogDataApi: vi.fn() }));

it("links to the default campaign when it has visible products", async () => {
  vi.mocked(catalogDataApi)
    .mockResolvedValueOnce(
      Response.json([{ product_slugs: ["watch"], variant_rules: { v: {} } }]),
    )
    .mockResolvedValueOnce(
      Response.json([{ slug: "watch", variants: [{ id: "v" }] }]),
    );
  const link = await endedPromotionLink();
  expect(catalogDataApi).toHaveBeenCalledWith(
    "catalog_promotions",
    expect.objectContaining({ query: expect.any(URLSearchParams) }),
  );
  expect(localizedPath("cn", link.path)).toBe("/cn/promotions/special-offers");
  expect(link.label).toBe("viewOffers");
});

it.each([{ rows: [] }, { rows: [{ product_slugs: [] }] }])(
  "links to all products when the default campaign is unavailable or empty ($rows)",
  async ({ rows }) => {
    vi.mocked(catalogDataApi).mockResolvedValueOnce(Response.json(rows));
    const link = await endedPromotionLink();
    expect(localizedPath("cn", link.path)).toBe("/cn/products");
    expect(localizedPath("en", link.path)).toBe("/products");
    expect(link.label).toBe("viewProducts");
  },
);
