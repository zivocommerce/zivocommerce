"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getCartCount } from "@/services/cartService";
import {
  CART_UPDATED_EVENT,
  getPendingCartOptimistic,
  type CartUpdatedDetail,
} from "@/utils/cartEvents";

/**
 * Cart badge count with optimistic deltas.
 * Reconcile uses server/local total + still-in-flight optimistic amount so
 * fast multi-clicks do not snap backward when an earlier request finishes first.
 */
export function useCartBadgeCount(authStatus?: string) {
  const [cartCount, setCartCount] = useState(0);
  const reconcileGen = useRef(0);

  const reconcile = useCallback(async () => {
    const gen = ++reconcileGen.current;
    const serverCount = await getCartCount();
    if (gen !== reconcileGen.current) return;
    setCartCount(Math.max(0, serverCount + getPendingCartOptimistic()));
  }, []);

  useEffect(() => {
    void reconcile();

    const onCartUpdated = (event: Event) => {
      const detail = (event as CustomEvent<CartUpdatedDetail>).detail;
      if (typeof detail?.delta === "number") {
        setCartCount((count) => Math.max(0, count + detail.delta!));
        return;
      }
      void reconcile();
    };

    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated);
    return () => window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated);
  }, [authStatus, reconcile]);

  return cartCount;
}
