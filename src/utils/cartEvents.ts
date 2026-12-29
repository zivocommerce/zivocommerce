export const CART_UPDATED_EVENT = "zivo-bag-changed";

export type CartUpdatedDetail = {
  /** Immediate badge change; counted as in-flight until confirmed or rolled back. */
  delta?: number;
  /**
   * Optimistic delta that is now included in the server/local cart total.
   * Subtracts from the pending buffer, then triggers a reconcile.
   */
  ackedShift?: number;
  /** Drop all in-flight optimistic deltas (e.g. cart cleared after checkout). */
  wipeWaiting?: boolean;
  /** Re-read the badge from the cart total without changing in-flight deltas. */
  reconcile?: boolean;
  /** Persisted cart changed outside the cart page; that page should re-read lines. */
  reloadRows?: boolean;
};

/** Optimistic deltas not yet reflected in getCartCount(). */
let pendingOptimistic = 0;

export function getPendingCartOptimistic(): number {
  return pendingOptimistic;
}

export function notifyCartUpdated(detail?: CartUpdatedDetail) {
  if (typeof window === "undefined") return;

  const payload = detail ?? {};

  if (typeof payload.delta === "number") {
    pendingOptimistic += payload.delta;
    window.dispatchEvent(
      new CustomEvent(CART_UPDATED_EVENT, {
        detail: { delta: payload.delta },
      }),
    );
    return;
  }

  if (payload.reconcile) {
    window.dispatchEvent(
      new CustomEvent(CART_UPDATED_EVENT, {
        detail: { reloadRows: false },
      }),
    );
    return;
  }

  if (payload.wipeWaiting) {
    pendingOptimistic = 0;
  } else if (typeof payload.ackedShift === "number") {
    const next = pendingOptimistic - payload.ackedShift;
    // Confirm without a matching optimistic must not invent pending debt/credit
    // (e.g. wishlist addToCart with no prior delta).
    if (payload.ackedShift > 0) {
      pendingOptimistic = Math.max(0, next);
    } else if (payload.ackedShift < 0) {
      pendingOptimistic = Math.min(0, next);
    } else {
      pendingOptimistic = next;
    }
  }

  window.dispatchEvent(
    new CustomEvent(CART_UPDATED_EVENT, {
      detail: { reloadRows: payload.reloadRows === true },
    }),
  );
}
