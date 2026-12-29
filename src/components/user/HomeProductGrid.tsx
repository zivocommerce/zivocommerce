"use client";

import ProductGrid from "@/components/user/ProductGrid";
import HomeSectionEmpty from "@/components/common/HomeSectionEmpty";
import type { ProductDisplay } from "@/utils/productHelper";

export default function HomeProductGrid({
  products,
  emptyTitle,
  emptyDescription,
  emptyActionHref,
  emptyActionLabel,
}: {
  products: ProductDisplay[];
  emptyTitle?: string;
  emptyDescription?: string;
  emptyActionHref?: string;
  emptyActionLabel?: string;
}) {
  if (products.length === 0) {
    if (!emptyTitle) return null;
    return (
      <HomeSectionEmpty
        title={emptyTitle}
        description={emptyDescription ?? ""}
        actionHref={emptyActionHref}
        actionLabel={emptyActionLabel}
      />
    );
  }

  return (
    <ProductGrid products={products} onAddToCart={() => {}} emptyMessage="" />
  );
}
