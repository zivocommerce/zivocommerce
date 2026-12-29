"use client";

import dynamic from "next/dynamic";
import ProductCard from "./ProductCard";
import ProductSkeleton from "./skeleton/ProductSkeleton";
import { useState, useEffect } from "react";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import { checkMultipleWishlisted } from "@/services/wishlistService";
import type { QuickAddPreview } from "@/components/user/product/QuickAddDialog";
import type { ProductTagDisplay } from "@/utils/productHelper";

const CHUNK_RETRY_DELAY_MS = 1000;

function importQuickAddDialog(
  retries = 2,
): Promise<typeof import("@/components/user/product/QuickAddDialog")> {
  return import("@/components/user/product/QuickAddDialog").catch(
    (error: unknown) => {
      if (retries <= 0) throw error;
      return new Promise<void>((resolve) =>
        setTimeout(resolve, CHUNK_RETRY_DELAY_MS),
      ).then(() => importQuickAddDialog(retries - 1));
    },
  );
}

const QuickAddDialog = dynamic(importQuickAddDialog, { ssr: false });

interface Product {
  slug: string;
  name: string;
  price: number;
  salePrice?: number;
  priceFrom?: boolean;
  image: string;
  hoverImage?: string;
  brandName?: string;
  tags?: ProductTagDisplay[];
  variantId?: string;
  stock?: number;
  fulfillmentType?: string | null;
}

interface ProductGridProps {
  products: Product[];
  onAddToCart: (id: string) => void;
  emptyMessage?: string;
  limit?: number;
  columns?: 2 | 3 | 4 | 5;
  cardStyle?: "default" | "compact" | "featured";
  isLoading?: boolean;
}

function needsVariantPicker(product: Product) {
  return Boolean(product.priceFrom);
}

export default function ProductGrid({
  products,
  onAddToCart,
  emptyMessage = "No products available",
  limit,
  columns = 4,
  cardStyle = "default",
  isLoading = false,
}: ProductGridProps) {
  const { status: authStatus, userId } = useGen3Session();
  const [wishlistMap, setWishlistMap] = useState<Record<string, boolean>>({});
  const [pickerSlug, setPickerSlug] = useState<string | null>(null);
  const [pickerPreview, setPickerPreview] = useState<QuickAddPreview | null>(
    null,
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMounted, setPickerMounted] = useState(false);
  const hasPickerProducts = products.some(needsVariantPicker);

  useEffect(() => {
    let active = true;
    setWishlistMap({});
    if (authStatus === "authenticated") {
      checkMultipleWishlisted(products)
        .then((result) => {
          if (active) setWishlistMap(result);
        })
        .catch(() => {
          if (active) setWishlistMap({});
        });
    }
    return () => {
      active = false;
    };
  }, [products, authStatus, userId]);

  useEffect(() => {
    if (hasPickerProducts) void importQuickAddDialog().catch(() => {});
  }, [hasPickerProducts]);

  const handleWishlistChange = (slug: string, wishlisted: boolean) => {
    setWishlistMap((prev) => ({ ...prev, [slug]: wishlisted }));
  };

  const displayProducts = limit ? products.slice(0, limit) : products;
  const openPicker = (slug: string) => {
    const product = products.find((item) => item.slug === slug);
    setPickerPreview(
      product
        ? {
            name: product.name,
            price: product.price,
            salePrice: product.salePrice,
            image: product.image,
            brandName: product.brandName,
          }
        : null,
    );
    setPickerSlug(slug);
    setPickerMounted(true);
    setPickerOpen(true);
  };

  if (isLoading)
    return <ProductSkeleton columns={columns} count={limit || 8} />;
  if (displayProducts.length === 0)
    return <div className="zivo-shelves-vacant">{emptyMessage}</div>;

  return (
    <>
      <div
        className={`zivo-shelves-mesh-v2 zivo-shelves-mesh-${columns} zivo-shelves-mesh${cardStyle}`}
      >
        {displayProducts.map((product) => (
          <ProductCard
            key={product.slug}
            {...product}
            onAddToCart={onAddToCart}
            needsPicker={needsVariantPicker(product)}
            onOpenPicker={openPicker}
            isWishlisted={wishlistMap[product.slug] || false}
            onWishlistChange={handleWishlistChange}
          />
        ))}
      </div>
      {pickerMounted ? (
        <QuickAddDialog
          slug={pickerSlug}
          preview={pickerPreview}
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
        />
      ) : null}
    </>
  );
}
