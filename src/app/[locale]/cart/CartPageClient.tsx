"use client";

import { localizedPath } from "@/i18n/localizedPath";

import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { Link, useRouter } from "@/i18n/routing";
import { useTranslations, useLocale } from "next-intl";
import { useGen3AuthStatus } from "@/hooks/useGen3AuthStatus";
import Image from "next/image";
import { Button, IconButton, Checkbox, Snackbar, Alert } from "@mui/material";
import LocalOfferIcon from "@mui/icons-material/LocalOffer";
import ExpandMore from "@mui/icons-material/ExpandMore";
import ExpandLess from "@mui/icons-material/ExpandLess";
import {
  getLocalCart,
  saveLocalCart,
  listCartLineItems,
  cartLineStubs,
  enrichCartLineItems,
  updateGen3CartLine,
  type EnrichedCartItem,
} from "@/services/cartService";
import { getCdnImageUrl } from "@/utils/cdn";
import CartSkeleton from "@/components/user/skeleton/CartSkeleton";
import { saveCheckoutItems, type CheckoutItem } from "@/utils/checkoutHelper";
import { prepareLoginRedirect } from "@/utils/requireAuth";
import LoginRequiredDialog from "@/components/common/LoginRequiredDialog";
import { productVariantKey } from "@/utils/cartWishlistKey";
import {
  formatLocalizedRecord,
  localeToLang,
  resolveLocalizedFromLocale,
} from "@/i18n/locales";
import { formatSaleDateTime } from "@/lib/format/formatSaleDateTime";
import ProductSaleCountdown from "@/components/user/product/ProductSaleCountdown";
import PromoEndCountdown from "@/components/user/product/PromoEndCountdown";
import { fetchActivePromotionsClient } from "@/lib/pricing/fetchActivePromotionsClient";
import {
  resolveEffectivePrice,
  type PromotionRecord,
  type PriceJson,
} from "@/lib/pricing/resolveEffectivePrice";
import {
  formatThresholdOffLabel,
  isSiteWideThreshold,
} from "@/lib/pricing/formatPromoLabel";
import {
  resolveBestThresholdDiscount,
  resolveThresholdDisplay,
} from "@/lib/pricing/resolveOrderDiscounts";
import {
  formatMoney,
  multiplyMoney,
  roundMoney,
  sumMoney,
} from "@/utils/money";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";
import { computeStoreTax } from "@/config/storeCommerce";
import { maxQuantityPerOrder } from "@/lib/product/soldIndividually";
import {
  trackAddToCart,
  trackRemoveFromCart,
} from "@/utils/visitorTrackingClient";
import { startNavigationProgress } from "@/utils/navigationProgress";
import {
  CART_UPDATED_EVENT,
  notifyCartUpdated,
  type CartUpdatedDetail,
} from "@/utils/cartEvents";

const PREVIEW_LIMIT = 8;

type QtyHold = { qty: number; settledRev?: number };
type DeleteHold = { confirmedRev?: number };

function lineId(productSlug: string, variantId: string) {
  return productVariantKey(productSlug, variantId);
}

type JSONValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JSONValue }
  | JSONValue[];

type CartItemWithDetails = EnrichedCartItem;

function isCartItemBlocked(item: CartItemWithDetails): boolean {
  return !!(item.isInvalid || item.outOfStock || item.saleNotStarted);
}

function formatSaleStartAt(
  value: string | null | undefined,
  locale: string,
): string {
  return formatSaleDateTime(value, locale) ?? "";
}

export default function CartPageClient() {
  const t = useTranslations("bill");
  const locale = useLocale();
  const lang = localeToLang(locale);
  const router = useRouter();
  const authStatus = useGen3AuthStatus();
  const { currency, taxEnabled, taxRate, guestCheckoutEnabled } =
    useStoreCommerce();
  const formatPrice = useCallback(
    (amount: number) => formatMoney(amount, currency, locale),
    [currency, locale],
  );
  const [cartItems, setCartItems] = useState<CartItemWithDetails[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [showAdjustNotice, setShowAdjustNotice] = useState(false);
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const [promotions, setPromotions] = useState<PromotionRecord[]>([]);
  const [showAllItems, setShowAllItems] = useState(false);
  const [detailsReady, setDetailsReady] = useState(false);
  const loadGen = useRef(0);
  const revClock = useRef(0);
  const cartItemIdsRef = useRef<Set<string>>(new Set());
  const qtyHolds = useRef(new Map<string, QtyHold>());
  const deleteHolds = useRef(new Map<string, DeleteHold>());

  const bumpRev = () => {
    revClock.current += 1;
    return revClock.current;
  };

  useEffect(() => {
    cartItemIdsRef.current = new Set(cartItems.map((item) => item.id));
  }, [cartItems]);

  useEffect(() => {
    void fetchActivePromotionsClient().then(setPromotions);
  }, []);

  useEffect(() => {
    if (authStatus === "configuring" || authStatus === "unavailable") return;
    let alive = true;

    const loadCart = async (mode: "replace" | "refresh") => {
      const gen = ++loadGen.current;
      const loadRev = bumpRev();
      const stale = () => !alive || gen !== loadGen.current;
      const hidden = (id: string) => {
        const hold = deleteHolds.current.get(id);
        if (!hold) return false;
        if (hold.confirmedRev === undefined) return true;
        return loadRev <= hold.confirmedRev;
      };
      const heldQty = (id: string, snapshotQty: number) => {
        const hold = qtyHolds.current.get(id);
        if (!hold) return snapshotQty;
        if (hold.settledRev === undefined || hold.settledRev > loadRev) {
          return hold.qty;
        }
        return snapshotQty;
      };

      try {
        if (mode === "replace") {
          setDetailsReady(false);
          qtyHolds.current.clear();
          deleteHolds.current.clear();
          cartItemIdsRef.current = new Set();
          setLoading(true);
          setCartItems([]);
          setSelectedItems(new Set());
        }
        const useServerCart = authStatus === "authenticated";
        let lines = await listCartLineItems({ authenticated: useServerCart });
        if (stale()) return;

        lines = lines.filter(
          (line) => !hidden(lineId(line.productSlug, line.variantId)),
        );

        if (lines.length > 0) {
          const stubs = cartLineStubs(lines).map((stub) => ({
            ...stub,
            quantity: heldQty(stub.id, stub.quantity),
          }));
          const knownIds = cartItemIdsRef.current;
          setCartItems((current) => {
            if (stale()) return current;
            const liveById = new Map(current.map((row) => [row.id, row]));
            return stubs
              .filter((stub) => !hidden(stub.id))
              .map((stub) => liveById.get(stub.id) ?? stub);
          });
          setSelectedItems((prev) => {
            if (stale()) return prev;
            const next = new Set<string>();
            for (const stub of stubs) {
              if (!knownIds.has(stub.id) || prev.has(stub.id)) {
                next.add(stub.id);
              }
            }
            return next;
          });
          setLoading(false);
        }

        const itemsWithDetails = await enrichCartLineItems(lines);
        if (stale()) return;

        const sorted = itemsWithDetails.sort(
          (a, b) =>
            (isCartItemBlocked(a) ? 1 : 0) - (isCartItemBlocked(b) ? 1 : 0),
        );
        const displayed = sorted.map((item) => ({
          ...item,
          quantity: heldQty(item.id, item.quantity),
        }));
        setCartItems((current) => {
          if (stale()) return current;
          const liveIds = new Set(current.map((row) => row.id));
          const paintedEarly = lines.length > 0;
          return displayed.filter(
            (item) =>
              !hidden(item.id) && (!paintedEarly || liveIds.has(item.id)),
          );
        });
        setSelectedItems((prev) => {
          if (stale()) return prev;
          if (lines.length === 0) {
            return new Set(
              displayed
                .filter((item) => !isCartItemBlocked(item) && !hidden(item.id))
                .map((item) => item.id),
            );
          }
          const next = new Set<string>();
          for (const item of displayed) {
            if (
              !isCartItemBlocked(item) &&
              !hidden(item.id) &&
              prev.has(item.id)
            ) {
              next.add(item.id);
            }
          }
          return next;
        });
        if (stale()) return;
        for (const [id, hold] of qtyHolds.current) {
          if (hold.settledRev !== undefined && hold.settledRev <= loadRev) {
            qtyHolds.current.delete(id);
          }
        }
        for (const [id, hold] of deleteHolds.current) {
          if (hold.confirmedRev !== undefined && loadRev > hold.confirmedRev) {
            deleteHolds.current.delete(id);
          }
        }
        setDetailsReady(true);

        const clamps: Array<{
          id: string;
          productSlug: string;
          variantId: string;
          owner?: string;
          limit: number;
          fromQty: number;
        }> = [];
        for (const item of displayed) {
          const limit =
            item.stock === undefined
              ? undefined
              : maxQuantityPerOrder(item.soldIndividually, item.stock);
          if (
            !item.isInvalid &&
            !item.outOfStock &&
            !item.saleNotStarted &&
            limit !== undefined &&
            item.quantity > limit &&
            heldQty(item.id, item.quantity) === item.quantity
          ) {
            clamps.push({
              id: item.id,
              productSlug: item.productSlug,
              variantId: item.variantId,
              owner: item.owner,
              limit,
              fromQty: item.quantity,
            });
          }
        }
        const persisted = (
          useServerCart ? clamps.filter((item) => item.owner) : clamps
        ).filter((item) => heldQty(item.id, item.fromQty) === item.fromQty);
        try {
          if (useServerCart) {
            await Promise.all(
              persisted.map((item) =>
                updateGen3CartLine(item.variantId, item.limit),
              ),
            );
          } else if (persisted.length > 0) {
            const local = getLocalCart();
            for (const item of persisted) {
              const idx = local.findIndex(
                (line) =>
                  line.productSlug === item.productSlug &&
                  line.variantId === item.variantId,
              );
              if (idx >= 0) local[idx].quantity = item.limit;
            }
            saveLocalCart(local);
          }
        } catch (error) {
          console.error(error);
          return;
        }
        if (stale()) return;
        const stillClamped = persisted.filter(
          (item) => heldQty(item.id, item.fromQty) === item.fromQty,
        );
        if (stillClamped.length === 0) return;
        setShowAdjustNotice(true);
        notifyCartUpdated({ reconcile: true });
        const clamped = new Map(
          stillClamped.map((item) => [
            item.id,
            { limit: item.limit, fromQty: item.fromQty },
          ]),
        );
        setCartItems((current) => {
          if (stale()) return current;
          return current.map((item) => {
            const clamp = clamped.get(item.id);
            if (!clamp) return item;
            if (heldQty(item.id, clamp.fromQty) !== clamp.fromQty) return item;
            return { ...item, quantity: clamp.limit };
          });
        });
      } catch (e) {
        console.error(e);
      } finally {
        if (!stale()) setLoading(false);
      }
    };

    void loadCart("replace");

    const onCartUpdated = (event: Event) => {
      const detail = (event as CustomEvent<CartUpdatedDetail>).detail;
      if (!detail?.reloadRows) return;
      void loadCart("refresh");
    };
    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated);

    return () => {
      alive = false;
      window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated);
    };
  }, [authStatus]);

  const getPrice = (item: CartItemWithDetails) => {
    if (!item.variant?.price) return { price: 0 };
    const resolved = resolveEffectivePrice({
      productSlug: item.productSlug,
      price: item.variant.price as PriceJson,
      variantId: item.variantId,
      currency,
      promotions,
    });
    return {
      price: resolved.listPrice,
      salePrice: resolved.isOnSale ? resolved.effectivePrice : undefined,
    };
  };

  const getName = (item: CartItemWithDetails) =>
    resolveLocalizedFromLocale(item.product?.name, locale) ||
    t("bag.shelfitem");

  const [savingQuantity, setSavingQuantity] = useState(false);
  const updateQuantity = async (id: string, delta: number) => {
    const item = cartItems.find((i) => i.id === id);
    if (!item || item.stock === undefined) return;
    const cap = maxQuantityPerOrder(item.soldIndividually, item.stock);
    const previousQty = item.quantity;
    const newQty = Math.min(cap, Math.max(1, item.quantity + delta));
    if (savingQuantity || newQty === previousQty) return;
    setSavingQuantity(true);
    qtyHolds.current.set(id, { qty: newQty });
    setCartItems((items) =>
      items.map((i) => (i.id === id ? { ...i, quantity: newQty } : i)),
    );
    notifyCartUpdated({ delta });
    try {
      if (authStatus === "authenticated") {
        await updateGen3CartLine(item.variantId, newQty);
      } else if (authStatus === "unauthenticated") {
        const local = getLocalCart();
        const idx = local.findIndex(
          (line) =>
            line.productSlug === item.productSlug &&
            line.variantId === item.variantId,
        );
        if (idx >= 0) {
          local[idx].quantity = newQty;
          saveLocalCart(local);
        }
      }
      notifyCartUpdated({ ackedShift: delta });
      const hold = qtyHolds.current.get(id);
      if (hold && hold.qty === newQty) hold.settledRev = bumpRev();

      const trackPath = localizedPath(locale, "/cart");
      if (delta > 0) {
        trackAddToCart(item.productSlug, trackPath, locale);
      } else {
        trackRemoveFromCart(item.productSlug, trackPath, locale);
      }
    } catch (e) {
      console.error(e);
      setCartItems((items) =>
        items.map((row) =>
          row.id === id && row.quantity === newQty
            ? { ...row, quantity: previousQty }
            : row,
        ),
      );
      notifyCartUpdated({ delta: -delta });
      const hold = qtyHolds.current.get(id);
      if (hold && hold.qty === newQty) {
        qtyHolds.current.set(id, { qty: previousQty, settledRev: bumpRev() });
      }
    } finally {
      setSavingQuantity(false);
    }
  };

  const removeItem = async (id: string) => {
    const item = cartItems.find((i) => i.id === id);
    if (!item) return;
    const authAtDelete = authStatus;
    deleteHolds.current.set(id, {});
    setCartItems((items) => items.filter((i) => i.id !== id));
    setSelectedItems((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    notifyCartUpdated({ delta: -item.quantity });
    try {
      if (authStatus === "authenticated") {
        await updateGen3CartLine(item.variantId, 0);
      } else if (authStatus === "unauthenticated") {
        const local = getLocalCart().filter(
          (line) =>
            !(
              line.productSlug === item.productSlug &&
              line.variantId === item.variantId
            ),
        );
        saveLocalCart(local);
      }
      notifyCartUpdated({ ackedShift: -item.quantity });
      const hold = deleteHolds.current.get(id);
      if (hold) hold.confirmedRev = bumpRev();
      trackRemoveFromCart(
        item.productSlug,
        localizedPath(locale, "/cart"),
        locale,
      );
    } catch (e) {
      console.error(e);
      deleteHolds.current.delete(id);
      notifyCartUpdated({ delta: item.quantity });
      if (authStatus !== authAtDelete) return;
      setCartItems((current) =>
        current.some((row) => row.id === item.id)
          ? current
          : [...current, item],
      );
      setSelectedItems((prev) => {
        const next = new Set(prev);
        next.add(item.id);
        return next;
      });
    }
  };

  const selectedCartItems = useMemo(
    () => cartItems.filter((item) => selectedItems.has(item.id)),
    [cartItems, selectedItems],
  );

  const hiddenItemCount = Math.max(0, cartItems.length - PREVIEW_LIMIT);
  const visibleCartItems = useMemo(
    () => (showAllItems ? cartItems : cartItems.slice(0, PREVIEW_LIMIT)),
    [cartItems, showAllItems],
  );

  const lineSubtotals = useMemo(
    () =>
      selectedCartItems.map((item) => {
        if (!item.variant?.price) {
          return { productSlug: item.productSlug, subtotal: 0 };
        }
        const resolved = resolveEffectivePrice({
          productSlug: item.productSlug,
          price: item.variant.price as PriceJson,
          variantId: item.variantId,
          currency,
          promotions,
        });
        const unit = resolved.isOnSale
          ? resolved.effectivePrice
          : resolved.listPrice;
        return {
          productSlug: item.productSlug,
          subtotal: multiplyMoney(unit, item.quantity),
        };
      }),
    [selectedCartItems, promotions, currency],
  );

  const subtotalAmount = useMemo(
    () => sumMoney(...lineSubtotals.map((line) => line.subtotal)),
    [lineSubtotals],
  );

  const thresholdResult = useMemo(
    () =>
      resolveBestThresholdDiscount({
        subtotal: subtotalAmount,
        lines: lineSubtotals,
        promotions,
      }),
    [subtotalAmount, lineSubtotals, promotions],
  );

  const thresholdDiscount = thresholdResult.amount;

  const selectedPieceCount = useMemo(
    () =>
      selectedCartItems.reduce(
        (sum, item) =>
          isCartItemBlocked(item) ? sum : sum + (item.quantity || 0),
        0,
      ),
    [selectedCartItems],
  );

  const thresholdDisplay = useMemo(() => {
    const hint = resolveThresholdDisplay({
      subtotal: subtotalAmount,
      lines: lineSubtotals,
      promotions,
    });
    if (!hint) return null;
    const promotion = hint.promotion;
    return {
      type: hint.type,
      siteWide: isSiteWideThreshold(promotion),
      minOrder: promotion.minOrderAmount ?? 0,
      offLabel: formatThresholdOffLabel(promotion, formatPrice),
      amount: hint.amount,
      gap: hint.gap,
      endDate: promotion.endDate || null,
    };
  }, [subtotalAmount, lineSubtotals, promotions, formatPrice]);

  const thresholdHintText = (() => {
    if (!thresholdDisplay) return null;
    const min = formatPrice(thresholdDisplay.minOrder);
    const off = thresholdDisplay.offLabel;
    if (thresholdDisplay.type === "applied") {
      return thresholdDisplay.siteWide
        ? t("settle.spendgateUsedStorefrontsiteBroad", { min, off })
        : t("settle.spendgateUsed", { min, off });
    }
    return thresholdDisplay.siteWide
      ? t("settle.spendgateNearlyStorefrontsiteBroad", {
          gap: formatPrice(thresholdDisplay.gap ?? 0),
          min,
          off,
        })
      : t("settle.spendgateNearly", {
          gap: formatPrice(thresholdDisplay.gap ?? 0),
          min,
          off,
        });
  })();

  const discountedSubtotal = roundMoney(
    Math.max(0, subtotalAmount - thresholdDiscount),
  );
  const taxAmount = computeStoreTax(discountedSubtotal, {
    taxEnabled,
    taxRate,
  });
  const totalAmount = roundMoney(discountedSubtotal + taxAmount);

  const handleCheckout = async () => {
    const selected = cartItems.filter(
      (i) => selectedItems.has(i.id) && !isCartItemBlocked(i),
    );
    if (!selected.length || !detailsReady) return;
    if (selected.some((item) => !item.variant)) return;
    const parse = (d: unknown): JSONValue => {
      try {
        return typeof d === "string" ? JSON.parse(d) : (d as JSONValue);
      } catch {
        return d as JSONValue;
      }
    };
    saveCheckoutItems(
      selected.map(
        (item) =>
          ({
            id: item.id,
            productSlug: item.productSlug,
            variantId: item.variantId,
            quantity: item.quantity,
            product: {
              name: item.product?.name ?? "",
              imageKeys: item.product?.imageKeys ?? null,
              fulfillmentType: item.product?.fulfillmentType ?? null,
            },
            variant: {
              price: parse(item.variant?.price || 0) as any,
              salePrice: getPrice(item).salePrice ?? null,
              attributes: parse(item.variant?.attributes || {}) as any,
            },
          }) as CheckoutItem,
      ),
    );
    const checkoutPath = "/checkout";
    if (authStatus === "configuring" || authStatus === "unavailable") return;
    if (authStatus === "authenticated" || guestCheckoutEnabled) {
      startNavigationProgress();
      router.push(checkoutPath);
      return;
    }
    prepareLoginRedirect(localizedPath(locale, "/checkout"));
    setShowLoginDialog(true);
  };

  return (
    <>
      <Snackbar
        open={showAdjustNotice}
        autoHideDuration={6000}
        onClose={() => setShowAdjustNotice(false)}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
        sx={{ marginTop: "80px" }}
      >
        <Alert
          onClose={() => setShowAdjustNotice(false)}
          severity="warning"
          sx={{ width: "100%" }}
        >
          {t("bag.qtyTuned")}
        </Alert>
      </Snackbar>
      {loading && cartItems.length === 0 ? (
        <CartSkeleton />
      ) : cartItems.length === 0 ? (
        <div className="zivo-bag-vacant">
          <p>{t("bag.vacant")}</p>
          <Button variant="contained" component={Link} href="/products">
            {t("bag.headBrowsing")}
          </Button>
        </div>
      ) : (
        <div className="zivo-bag-matter">
          <div className="zivo-bag-entries">
            {visibleCartItems.map((item) => {
              const { price, salePrice } = getPrice(item);
              const name = getName(item);
              const variantText = formatLocalizedRecord(
                item.variant?.attributes,
                lang,
              );
              return (
                <div
                  key={item.id}
                  className={`zivo-bag-entryitem ${isCartItemBlocked(item) ? "zivo-bag-entryitem-bad" : ""}`}
                >
                  <Checkbox
                    checked={selectedItems.has(item.id)}
                    onChange={() => {
                      if (isCartItemBlocked(item)) return;
                      setSelectedItems((prev) => {
                        const s = new Set(prev);
                        s.has(item.id) ? s.delete(item.id) : s.add(item.id);
                        return s;
                      });
                    }}
                    disabled={isCartItemBlocked(item)}
                  />
                  <div className="zivo-bag-entryitem-photo">
                    {item.product?.imageKeys?.[0] && (
                      <Image
                        src={getCdnImageUrl(item.product.imageKeys[0], name)}
                        alt={name}
                        width={100}
                        height={100}
                        style={{
                          width: "100%",
                          height: "100%",
                          objectFit: "contain",
                        }}
                      />
                    )}
                  </div>
                  <div className="zivo-bag-entryitem-facts">
                    <h3 className="zivo-bag-entryitem-titletext">{name}</h3>
                    {variantText ? (
                      <p className="zivo-bag-entryitem-optionvar">
                        {variantText}
                      </p>
                    ) : null}
                    {item.isInvalid && (
                      <p className="zivo-bag-entryitem-bad-bulletin">
                        {t("bag.entryBad")}
                      </p>
                    )}
                    {item.saleNotStarted && item.saleStartAt && (
                      <ProductSaleCountdown
                        saleStartAt={item.saleStartAt}
                        saleStartAtLabel={formatSaleStartAt(
                          item.saleStartAt,
                          locale,
                        )}
                        variant="compact"
                        translationNamespace="bill"
                        translationPrefix="bag"
                        className="zivo-bag-entryitem-markdown-timeremain"
                      />
                    )}
                  </div>
                  <div className="zivo-bag-entryitem-units">
                    {!isCartItemBlocked(item) && (
                      <>
                        <IconButton
                          size="small"
                          onClick={() => updateQuantity(item.id, -1)}
                          disabled={
                            savingQuantity ||
                            item.isInvalid ||
                            item.stock === undefined ||
                            item.quantity <= 1
                          }
                        >
                          -
                        </IconButton>
                        <span className="zivo-units-show">{item.quantity}</span>
                        <IconButton
                          size="small"
                          onClick={() => updateQuantity(item.id, 1)}
                          disabled={
                            savingQuantity ||
                            item.isInvalid ||
                            item.stock === undefined ||
                            item.quantity >=
                              maxQuantityPerOrder(
                                item.soldIndividually,
                                item.stock ?? 0,
                              )
                          }
                        >
                          +
                        </IconButton>
                      </>
                    )}
                  </div>
                  <div className="zivo-bag-entryitem-partialsum">
                    {item.outOfStock ? (
                      <span className="zivo-bag-entryitem-outside-from-inventory">
                        {t("bag.awayAmongInventory")}
                      </span>
                    ) : item.saleNotStarted ? (
                      <span className="zivo-bag-entryitem-outside-from-inventory">
                        {t("bag.markdownWaiting")}
                      </span>
                    ) : item.variant?.price ? (
                      formatPrice(
                        multiplyMoney(salePrice ?? price, item.quantity),
                      )
                    ) : null}
                  </div>
                  <IconButton
                    className="zivo-bag-entryitem-drop"
                    onClick={() => removeItem(item.id)}
                  >
                    ×
                  </IconButton>
                </div>
              );
            })}
            {hiddenItemCount > 0 && (
              <button
                type="button"
                className="zivo-bag-entries-flip"
                onClick={() => setShowAllItems((open) => !open)}
              >
                {showAllItems ? (
                  <>
                    {t("settle.revealFewerEntries")}
                    <ExpandLess fontSize="inherit" />
                  </>
                ) : (
                  <>
                    {t("settle.revealExtraEntries", { count: hiddenItemCount })}
                    <ExpandMore fontSize="inherit" />
                  </>
                )}
              </button>
            )}
          </div>
          <div className="zivo-bag-recap">
            <h2 className="zivo-bag-recap-headingtext">
              {t("bag.purchaseRollup")}
            </h2>
            {thresholdDisplay && thresholdHintText && (
              <div
                className={`zivo-bag-deal-cue-v2 zivo-bag-deal-cue${thresholdDisplay.type}`}
              >
                <LocalOfferIcon
                  className="zivo-bag-deal-cue-glyphicon"
                  fontSize="inherit"
                />
                <div className="zivo-bag-deal-cue-core">
                  {thresholdDisplay.type === "applied" ? (
                    <span className="zivo-bag-deal-cue-sum">
                      {thresholdDiscount > 0
                        ? `−${formatPrice(thresholdDiscount)}`
                        : `−${thresholdDisplay.offLabel}`}
                    </span>
                  ) : null}
                  <span className="zivo-bag-deal-cue-blurb">
                    {thresholdHintText}
                  </span>
                  {thresholdDisplay.endDate && (
                    <PromoEndCountdown
                      endsAt={thresholdDisplay.endDate}
                      variant="block"
                    />
                  )}
                </div>
              </div>
            )}
            <div className="zivo-bag-recap-rank">
              <span>{t("bag.linesum")}</span>
              <span>{formatPrice(subtotalAmount)}</span>
            </div>
            {thresholdDiscount > 0 && (
              <div className="zivo-bag-recap-rank zivo-bag-recap-rank--markdown">
                <span>{t("settle.spendgateMarkdown")}</span>
                <span>−{formatPrice(thresholdDiscount)}</span>
              </div>
            )}
            {taxEnabled && taxAmount > 0 ? (
              <div className="zivo-bag-recap-rank">
                <span>{t("purchases.levy")}</span>
                <span>{formatPrice(taxAmount)}</span>
              </div>
            ) : null}
            <div className="zivo-bag-recap-split" />
            <div className="zivo-bag-recap-entryitem-tally">
              {t("bag.pickedEntryTally", { count: selectedPieceCount })}
            </div>
            <div className="zivo-bag-recap-grand">
              <span>{t("bag.sumall")}</span>
              <span>{formatPrice(totalAmount)}</span>
            </div>
            <Button
              variant="contained"
              fullWidth
              className="zivo-settle-ctl"
              onClick={handleCheckout}
              disabled={
                savingQuantity ||
                selectedItems.size === 0 ||
                authStatus === "configuring" ||
                !detailsReady ||
                selectedCartItems.some(
                  (item) => !item.variant && !isCartItemBlocked(item),
                )
              }
            >
              {t("bag.settle")}
            </Button>
          </div>
        </div>
      )}
      <LoginRequiredDialog
        open={showLoginDialog}
        locale={locale}
        onClose={() => setShowLoginDialog(false)}
      />
    </>
  );
}
