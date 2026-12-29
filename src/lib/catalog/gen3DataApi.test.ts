import { afterEach, describe, expect, it, vi } from "vitest";
import { catalogBackendConfigured, catalogDataApi } from "./gen3DataApi";
import { listGen3Catalog, readCatalogPage } from "./gen3Catalog.server";
import { readGen3Taxonomy } from "./gen3Taxonomy.server";
import { getActivePromotions } from "@/lib/data/promotions";
import { getBlogData } from "@/lib/data/content";
import { getAllProducts } from "@/lib/data/products";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("catalog backend configuration", () => {
  it("treats a missing backend URL or key as unconfigured", () => {
    vi.stubEnv("AMPLIFY_BACKEND_URL", "");
    vi.stubEnv("AMPLIFY_BACKEND_PUBLISHABLE_KEY", "");
    expect(catalogBackendConfigured()).toBe(false);
  });

  it("returns empty storefront data instead of throwing when the backend is unset", async () => {
    vi.stubEnv("AMPLIFY_BACKEND_URL", "");
    vi.stubEnv("AMPLIFY_BACKEND_PUBLISHABLE_KEY", "");

    await expect(readCatalogPage({})).resolves.toEqual([]);
    await expect(listGen3Catalog()).resolves.toEqual([]);
    await expect(readGen3Taxonomy("catalog_brands")).resolves.toEqual([]);
    await expect(getActivePromotions()).resolves.toEqual([]);
    await expect(getAllProducts("en")).resolves.toEqual([]);
    await expect(getBlogData("en")).resolves.toEqual({
      categories: [],
      posts: [],
    });
  });

  it("still reports an unconfigured catalog API as unavailable", async () => {
    vi.stubEnv("AMPLIFY_BACKEND_URL", "");
    vi.stubEnv("AMPLIFY_BACKEND_PUBLISHABLE_KEY", "");
    const response = await catalogDataApi("catalog_products");
    expect(response.status).toBe(503);
  });
});
