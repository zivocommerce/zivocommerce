"use client";

import { fetchActivePromotionsClient } from "@/lib/pricing/fetchActivePromotionsClient";
import { resolveEffectivePrice } from "@/lib/pricing/resolveEffectivePrice";
import { useState, useEffect, useCallback, useRef } from "react";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import {
  listWishlistPage,
  removeFromWishlist,
  saveWishlistNote,
} from "@/services/wishlistService";
import { productVariantKey } from "@/utils/cartWishlistKey";
import {
  isExternalFulfillment,
  sanitizeExternalLink,
} from "@/config/fulfillment";
import { sortWishlistValidFirst } from "./sortWishlistItems";

type JSONValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JSONValue }
  | JSONValue[];

export interface WishlistItemWithDetails {
  id: string;
  productSlug: string;
  variantId: string;
  note: string;
  isInvalid?: boolean;
  isExternal?: boolean;
  externalHref?: string | null;
  product?: { name: JSONValue; imageKeys?: string[] | null };
  variant?: {
    price: JSONValue;
    salePrice?: JSONValue | null;
    stock: number;
    attributes: JSONValue;
  };
}

const PAGE_SIZE = 10;

export function useWishlistItems() {
  const { status: authStatus, userId } = useGen3Session();
  const [wishlistItems, setWishlistItems] = useState<WishlistItemWithDetails[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState(false);
  const cursor = useRef<string | null>(null);
  const generation = useRef(0);
  const loadingPage = useRef(false);

  const loadWishlist = useCallback(async () => {
    if (loadingPage.current) return;
    const current = generation.current;
    const after = cursor.current;
    loadingPage.current = true;
    setLoading(true);
    setError(false);
    try {
      const [rows, promotions] = await Promise.all([
        listWishlistPage(after, PAGE_SIZE + 1),
        fetchActivePromotionsClient(),
      ]);
      if (current !== generation.current) return;
      const page = rows.slice(0, PAGE_SIZE);
      const items = page.map((row): WishlistItemWithDetails => {
        const variant = row.variant;
        const product = variant?.product;
        const offer = resolveEffectivePrice({
          productSlug: row.product_slug,
          variantId: row.variant_id,
          price: variant?.price,
          promotions,
        });
        return {
          id: productVariantKey(row.product_slug, row.variant_id),
          productSlug: row.product_slug,
          variantId: row.variant_id,
          note: row.note,
          isExternal: isExternalFulfillment(product?.fulfillment_type),
          externalHref: sanitizeExternalLink(variant?.external_link),
          isInvalid: !variant || !product,
          product: product
            ? { name: product.name, imageKeys: product.image_keys }
            : undefined,
          variant: variant
            ? {
                price: variant.price,
                salePrice: offer.isOnSale ? offer.effectivePrice : null,
                stock: variant.stock,
                attributes: variant.attributes,
              }
            : undefined,
        };
      });
      cursor.current = page.at(-1)?.variant_id ?? after;
      setWishlistItems((previous) =>
        sortWishlistValidFirst(after ? [...previous, ...items] : items),
      );
      setHasMore(rows.length > PAGE_SIZE);
    } catch {
      if (current === generation.current) setError(true);
    } finally {
      if (current === generation.current) {
        loadingPage.current = false;
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    const requestGeneration = generation;
    requestGeneration.current += 1;
    cursor.current = null;
    loadingPage.current = false;
    setWishlistItems([]);
    setHasMore(false);
    setError(authStatus === "unavailable");
    setLoading(authStatus === "configuring");
    if (authStatus === "authenticated") void loadWishlist();
    return () => {
      requestGeneration.current += 1;
    };
  }, [authStatus, userId, loadWishlist]);

  useEffect(() => {
    if (!loading && !error && !wishlistItems.length && hasMore)
      void loadWishlist();
  }, [loading, error, wishlistItems.length, hasMore, loadWishlist]);

  async function removeItem(id: string) {
    const item = wishlistItems.find((row) => row.id === id);
    if (!item) return;
    const current = generation.current;
    setWishlistItems((items) => items.filter((row) => row.id !== id));
    const { success } = await removeFromWishlist(
      item.productSlug,
      item.variantId,
    );
    if (!success && current === generation.current) {
      setError(true);
      setWishlistItems((items) =>
        items.some((row) => row.id === id)
          ? items
          : sortWishlistValidFirst([...items, item]),
      );
    }
  }

  function updateNoteLocal(id: string, note: string) {
    setWishlistItems((items) =>
      items.map((item) => (item.id === id ? { ...item, note } : item)),
    );
  }

  async function saveNote(id: string, note: string) {
    const item = wishlistItems.find((row) => row.id === id);
    if (!item) return;
    const current = generation.current;
    try {
      await saveWishlistNote(item.variantId, note);
    } catch {
      if (current === generation.current) setError(true);
    }
  }

  return {
    authStatus,
    error,
    wishlistItems,
    loading,
    hasMore,
    removeItem,
    updateNoteLocal,
    saveNote,
    loadMore: loadWishlist,
  };
}
