"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import ProductGrid from "@/components/user/ProductGrid";
import ProductSkeleton from "@/components/user/skeleton/ProductSkeleton";
import ProductCatalogFilters, {
  type BrandFilterOption,
  type ProductCatalogSort,
} from "@/components/user/ProductCatalogFilters";
import type { ProductDisplay } from "@/utils/productHelper";
import "@/styles/frontend/default/zivo/pages/user/products/Products.css";

const PAGE_SIZE = 12;
const SORT_VALUES: ProductCatalogSort[] = [
  "default",
  "priceAsc",
  "priceDesc",
  "nameAsc",
];

type CatalogFilters = {
  keyword: string;
  brandSlug: string;
  inStockOnly: boolean;
  sort: ProductCatalogSort;
};

function effectivePrice(product: ProductDisplay): number {
  if (product.salePrice != null && product.salePrice < product.price) {
    return product.salePrice;
  }
  return product.price;
}

function parseSort(value: string | null): ProductCatalogSort {
  if (value && (SORT_VALUES as string[]).includes(value)) {
    return value as ProductCatalogSort;
  }
  return "default";
}

function filtersFromSearchParams(params: URLSearchParams): CatalogFilters {
  return {
    keyword: params.get("q") ?? "",
    brandSlug: params.get("maker") ?? "",
    inStockOnly: params.get("inStock") === "1",
    sort: parseSort(params.get("sort")),
  };
}

function buildCatalogQuery(input: CatalogFilters): string {
  const params = new URLSearchParams();
  const trimmedKeyword = input.keyword.trim();
  if (trimmedKeyword) params.set("q", trimmedKeyword);
  if (input.brandSlug) params.set("maker", input.brandSlug);
  if (input.inStockOnly) params.set("inStock", "1");
  if (input.sort !== "default") params.set("sort", input.sort);
  return params.toString();
}

export default function ProductListClient({
  products,
  emptyMessage,
}: {
  products: ProductDisplay[];
  emptyMessage?: string;
}) {
  return (
    <Suspense fallback={<ProductSkeleton columns={4} count={PAGE_SIZE} />}>
      <ProductListClientInner products={products} emptyMessage={emptyMessage} />
    </Suspense>
  );
}

function ProductListClientInner({
  products,
  emptyMessage,
}: {
  products: ProductDisplay[];
  emptyMessage?: string;
}) {
  const t = useTranslations("frontend");
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [filters, setFilters] = useState<CatalogFilters>(() =>
    filtersFromSearchParams(new URLSearchParams(searchParams.toString())),
  );
  const [displayCount, setDisplayCount] = useState(PAGE_SIZE);

  const { keyword, brandSlug, inStockOnly, sort } = filters;

  const updateFilters = (patch: Partial<CatalogFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
  };

  // Keep the address bar in sync without reading back into state (avoids replace races).
  useEffect(() => {
    const query = buildCatalogQuery(filters);
    const desiredSearch = query ? `?${query}` : "";
    if (
      window.location.pathname === pathname &&
      window.location.search === desiredSearch
    ) {
      return;
    }
    const nextUrl = query ? `${pathname}?${query}` : pathname;
    window.history.replaceState(window.history.state, "", nextUrl);
  }, [filters, pathname]);

  // Browser back/forward should restore filters from the URL.
  useEffect(() => {
    const onPopState = () => {
      setFilters(
        filtersFromSearchParams(new URLSearchParams(window.location.search)),
      );
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const brandOptions = useMemo<BrandFilterOption[]>(() => {
    const map = new Map<string, BrandFilterOption>();
    for (const product of products) {
      if (!product.brandSlug) continue;
      const existing = map.get(product.brandSlug);
      if (!existing) {
        map.set(product.brandSlug, {
          slug: product.brandSlug,
          name: product.brandName || product.brandSlug,
          logo: product.brandLogo,
        });
        continue;
      }
      if (!existing.logo && product.brandLogo) {
        existing.logo = product.brandLogo;
      }
    }
    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [products]);

  const filteredProducts = useMemo(() => {
    let next = products;
    const query = keyword.trim().toLowerCase();

    if (query) {
      next = next.filter((product) => {
        if (product.name.toLowerCase().includes(query)) return true;
        if (product.slug.toLowerCase().includes(query)) return true;
        if (product.brandName?.toLowerCase().includes(query)) return true;
        if (product.brandSlug?.toLowerCase().includes(query)) return true;
        return product.tags?.some((tag) =>
          tag.name.toLowerCase().includes(query),
        );
      });
    }
    if (brandSlug) {
      next = next.filter((product) => product.brandSlug === brandSlug);
    }
    if (inStockOnly) {
      next = next.filter((product) => (product.stock ?? 0) > 0);
    }

    if (sort === "default") return next;

    const sorted = [...next];
    switch (sort) {
      case "priceAsc":
        sorted.sort((a, b) => effectivePrice(a) - effectivePrice(b));
        break;
      case "priceDesc":
        sorted.sort((a, b) => effectivePrice(b) - effectivePrice(a));
        break;
      case "nameAsc":
        sorted.sort((a, b) => a.name.localeCompare(b.name));
        break;
    }
    return sorted;
  }, [products, keyword, brandSlug, inStockOnly, sort]);

  useEffect(() => {
    setDisplayCount(PAGE_SIZE);
  }, [keyword, brandSlug, inStockOnly, sort]);

  const displayed = filteredProducts.slice(0, displayCount);
  const hasMore = displayCount < filteredProducts.length;

  return (
    <>
      <ProductCatalogFilters
        brandOptions={brandOptions}
        brandSlug={brandSlug}
        keyword={keyword}
        inStockOnly={inStockOnly}
        sort={sort}
        totalCount={products.length}
        filteredCount={filteredProducts.length}
        onBrandChange={(nextBrand) => updateFilters({ brandSlug: nextBrand })}
        onKeywordChange={(nextKeyword) =>
          updateFilters({ keyword: nextKeyword })
        }
        onInStockChange={(nextInStock) =>
          updateFilters({ inStockOnly: nextInStock })
        }
        onSortChange={(nextSort) => updateFilters({ sort: nextSort })}
      />
      <ProductGrid
        products={displayed}
        onAddToCart={() => {}}
        emptyMessage={emptyMessage ?? t("shelfitem.vacant")}
      />
      {hasMore && (
        <div className="zivo-fetch-extra-holder">
          <button
            onClick={() => setDisplayCount((c) => c + PAGE_SIZE)}
            className="zivo-shelves-fetch-extra-ctl"
          >
            {t("shared.fetchExtra")}
          </button>
        </div>
      )}
    </>
  );
}
