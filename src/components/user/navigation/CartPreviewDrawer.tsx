"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Link, useRouter } from "@/i18n/routing";
import { useLocale, useTranslations } from "next-intl";
import { Button, Drawer, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import { useGen3AuthStatus } from "@/hooks/useGen3AuthStatus";
import LoginRequiredDialog from "@/components/common/LoginRequiredDialog";
import { saveCheckoutItems, type CheckoutItem } from "@/utils/checkoutHelper";
import { prepareLoginRedirect } from "@/utils/requireAuth";
import {
  enrichCartLineItems,
  getLocalCart,
  listCartLineItems,
  saveLocalCart,
  updateGen3CartLine,
  type EnrichedCartItem,
} from "@/services/cartService";
import { getCdnImageUrl } from "@/utils/cdn";
import {
  CART_UPDATED_EVENT,
  notifyCartUpdated,
  type CartUpdatedDetail,
} from "@/utils/cartEvents";
import { startNavigationProgress } from "@/utils/navigationProgress";
import {
  formatLocalizedRecord,
  localeToLang,
  resolveLocalizedFromLocale,
} from "@/i18n/locales";
import { fetchActivePromotionsClient } from "@/lib/pricing/fetchActivePromotionsClient";
import {
  resolveEffectivePrice,
  type PriceJson,
  type PromotionRecord,
} from "@/lib/pricing/resolveEffectivePrice";
import { formatMoney, multiplyMoney, sumMoney } from "@/utils/money";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";
import { maxQuantityPerOrder } from "@/lib/product/soldIndividually";
import {
  trackAddToCart,
  trackRemoveFromCart,
} from "@/utils/visitorTrackingClient";
import { localizedPath } from "@/i18n/localizedPath";
import { storefrontPortal } from "@/utils/storefrontPortal";

function isBlocked(item: EnrichedCartItem) {
  return !!(item.isInvalid || item.outOfStock || item.saleNotStarted);
}

function CartPreviewSkeleton({ label }: { label: string }) {
  return (
    <div className="zivo-bag-glance-bones" aria-busy="true" aria-live="polite">
      <span className="zivo-a11y-clip">{label}</span>
      <ul className="zivo-bag-glance-roster" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => (
          <li key={index} className="zivo-bag-glance-entryitem">
            <div className="zivo-bones-chunk zivo-bag-glance-bones-photoarea" />
            <div className="zivo-bag-glance-text">
              <div className="zivo-bones-chunk zivo-bag-glance-bones-stroke" />
              <div className="zivo-bones-chunk zivo-bag-glance-bones-stroke zivo-bag-glance-bones-stroke--brief" />
              <div className="zivo-bag-glance-bones-asideinfo">
                <div className="zivo-bones-chunk zivo-bag-glance-bones-units" />
                <div className="zivo-bones-chunk zivo-bag-glance-bones-cost" />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function CartPreviewDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("bill");
  const tFront = useTranslations("frontend");
  const locale = useLocale();
  const lang = localeToLang(locale);
  const router = useRouter();
  const authStatus = useGen3AuthStatus();
  const { currency, guestCheckoutEnabled } = useStoreCommerce();
  const [items, setItems] = useState<EnrichedCartItem[]>([]);
  const [settled, setSettled] = useState(false);
  const [detailsReady, setDetailsReady] = useState(false);
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const [promotions, setPromotions] = useState<PromotionRecord[]>([]);
  const loadGen = useRef(0);
  const promosLoaded = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    itemsRef.current = [];
    setItems([]);
    setSettled(false);
    setDetailsReady(false);
  }, [authStatus]);

  useEffect(() => {
    if (!open || promosLoaded.current) return;
    promosLoaded.current = true;
    void fetchActivePromotionsClient().then(setPromotions);
  }, [open]);

  useEffect(() => {
    if (!open || authStatus === "configuring" || authStatus === "unavailable") {
      return;
    }
    let alive = true;

    const load = async () => {
      const gen = ++loadGen.current;
      const stale = () => !alive || gen !== loadGen.current;
      const keepVisible = itemsRef.current.length > 0;
      if (!keepVisible) setDetailsReady(false);
      try {
        const lines = await listCartLineItems({
          authenticated: authStatus === "authenticated",
        });
        if (stale()) return;
        if (lines.length === 0) {
          itemsRef.current = [];
          setItems([]);
          setDetailsReady(true);
          setSettled(true);
          return;
        }
        const enriched = await enrichCartLineItems(lines);
        if (stale()) return;
        itemsRef.current = enriched;
        setItems(enriched);
        setDetailsReady(true);
        setSettled(true);
      } catch {
        if (stale()) return;
        itemsRef.current = [];
        setItems([]);
        setSettled(true);
      }
    };

    void load();

    const onCartUpdated = (event: Event) => {
      const detail = (event as CustomEvent<CartUpdatedDetail>).detail;
      if (!detail?.reloadRows) return;
      void load();
    };
    window.addEventListener(CART_UPDATED_EVENT, onCartUpdated);
    return () => {
      alive = false;
      window.removeEventListener(CART_UPDATED_EVENT, onCartUpdated);
    };
  }, [open, authStatus]);

  const formatPrice = (amount: number) => formatMoney(amount, currency, locale);

  const priced = useMemo(() => {
    return items.map((item) => {
      if (!item.variant?.price || isBlocked(item)) {
        return { item, price: 0, salePrice: undefined as number | undefined };
      }
      const resolved = resolveEffectivePrice({
        productSlug: item.productSlug,
        price: item.variant.price as PriceJson,
        variantId: item.variantId,
        currency,
        promotions,
      });
      return {
        item,
        price: resolved.listPrice,
        salePrice: resolved.isOnSale ? resolved.effectivePrice : undefined,
      };
    });
  }, [items, currency, promotions]);

  const subtotal = sumMoney(
    ...priced
      .filter((row) => !isBlocked(row.item) && row.price > 0)
      .map((row) =>
        multiplyMoney(row.salePrice || row.price, row.item.quantity),
      ),
  );

  const replaceItem = (id: string, quantity: number) => {
    const next = itemsRef.current.map((row) =>
      row.id === id ? { ...row, quantity } : row,
    );
    itemsRef.current = next;
    setItems(next);
  };

  const [savingQuantity, setSavingQuantity] = useState(false);
  const updateQuantity = async (id: string, delta: number) => {
    const item = itemsRef.current.find((row) => row.id === id);
    if (!item || item.stock === undefined || isBlocked(item)) return;
    const cap = maxQuantityPerOrder(item.soldIndividually, item.stock);
    const previousQty = item.quantity;
    const newQty = Math.min(cap, Math.max(1, previousQty + delta));
    if (savingQuantity || newQty === previousQty) return;
    setSavingQuantity(true);

    replaceItem(id, newQty);
    notifyCartUpdated({ delta: newQty - previousQty });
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
      notifyCartUpdated({
        ackedShift: newQty - previousQty,
        reloadRows: true,
      });
      const path = localizedPath(locale, "/");
      if (newQty > previousQty) {
        trackAddToCart(item.productSlug, path, locale);
      } else {
        trackRemoveFromCart(item.productSlug, path, locale);
      }
    } catch (error) {
      console.error(error);
      if (itemsRef.current.find((row) => row.id === id)?.quantity === newQty) {
        replaceItem(id, previousQty);
      }
      notifyCartUpdated({ delta: previousQty - newQty });
    } finally {
      setSavingQuantity(false);
    }
  };

  const removeItem = async (id: string) => {
    const item = itemsRef.current.find((row) => row.id === id);
    if (!item) return;
    const previous = itemsRef.current;
    const next = previous.filter((row) => row.id !== id);
    itemsRef.current = next;
    setItems(next);
    notifyCartUpdated({ delta: -item.quantity });
    try {
      if (authStatus === "authenticated") {
        await updateGen3CartLine(item.variantId, 0);
      } else if (authStatus === "unauthenticated") {
        saveLocalCart(
          getLocalCart().filter(
            (line) =>
              !(
                line.productSlug === item.productSlug &&
                line.variantId === item.variantId
              ),
          ),
        );
      }
      notifyCartUpdated({
        ackedShift: -item.quantity,
        reloadRows: true,
      });
      trackRemoveFromCart(item.productSlug, localizedPath(locale, "/"), locale);
    } catch (error) {
      console.error(error);
      itemsRef.current = previous;
      setItems(previous);
      notifyCartUpdated({ delta: item.quantity });
    }
  };

  const showSkeleton = items.length === 0 && !settled;
  const checkoutable = items.filter((item) => !isBlocked(item) && item.variant);
  const canCheckout =
    !savingQuantity &&
    detailsReady &&
    checkoutable.length > 0 &&
    authStatus !== "configuring" &&
    authStatus !== "unavailable";

  const handleCheckout = () => {
    if (!canCheckout) return;
    const parse = (value: unknown): CheckoutItem["variant"]["price"] => {
      try {
        return typeof value === "string"
          ? JSON.parse(value)
          : (value as CheckoutItem["variant"]["price"]);
      } catch {
        return value as CheckoutItem["variant"]["price"];
      }
    };
    saveCheckoutItems(
      checkoutable.map((item) => ({
        id: item.id,
        productSlug: item.productSlug,
        variantId: item.variantId,
        quantity: item.quantity,
        product: {
          name: (item.product?.name ?? "") as CheckoutItem["product"]["name"],
          imageKeys: item.product?.imageKeys ?? null,
          fulfillmentType: item.product?.fulfillmentType ?? null,
        },
        variant: {
          price: parse(item.variant?.price || 0),
          salePrice: parse(item.variant?.salePrice ?? null),
          attributes: parse(item.variant?.attributes || {}),
        },
      })),
    );
    if (authStatus === "authenticated" || guestCheckoutEnabled) {
      startNavigationProgress();
      onClose();
      router.push("/checkout");
      return;
    }
    prepareLoginRedirect(localizedPath(locale, "/checkout"));
    onClose();
    setShowLoginDialog(true);
  };

  const goTo = (event: React.MouseEvent<HTMLElement>) => {
    if (
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return;
    }
    startNavigationProgress();
    onClose();
  };

  const drawer = (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      container={storefrontPortal}
      sx={{ zIndex: 1400 }}
      aria-labelledby="zivo-bag-glance-headingtext"
      slotProps={{
        paper: {
          className: "zivo-bag-glance-slideout",
          id: "zivo-bag-glance-slideout",
        },
      }}
    >
      <header className="zivo-bag-glance-crest">
        <h2 id="zivo-bag-glance-headingtext">{t("bag.heading")}</h2>
        <IconButton
          aria-label={tFront("shared.shut")}
          onClick={onClose}
          size="small"
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </header>

      <div className="zivo-bag-glance-core" aria-busy={showSkeleton}>
        {showSkeleton ? (
          <CartPreviewSkeleton label={tFront("shared.waiting")} />
        ) : items.length === 0 ? (
          <p className="zivo-bag-glance-vacant">{t("bag.vacant")}</p>
        ) : (
          <ul className="zivo-bag-glance-roster">
            {priced.map(({ item, price, salePrice }) => {
              const name =
                resolveLocalizedFromLocale(item.product?.name, locale) ||
                t("bag.shelfitem");
              const variantText = formatLocalizedRecord(
                item.variant?.attributes,
                lang,
              );
              const imageKey = item.product?.imageKeys?.[0];
              const pendingDetails = !detailsReady && !item.variant;
              const blocked = !pendingDetails && isBlocked(item);
              const soldOut =
                !pendingDetails && !!item.outOfStock && !item.isInvalid;
              const href = `/product/${item.productSlug}`;
              return (
                <li
                  key={item.id}
                  className={`zivo-bag-glance-entryitem${blocked ? " zivo-flag-held" : ""}`}
                >
                  <Link
                    href={href}
                    className="zivo-bag-glance-photoarea"
                    onClick={goTo}
                  >
                    {imageKey ? (
                      <Image
                        src={getCdnImageUrl(imageKey, name)}
                        alt=""
                        width={72}
                        height={72}
                      />
                    ) : null}
                  </Link>
                  <div className="zivo-bag-glance-text">
                    <Link
                      href={href}
                      className="zivo-bag-glance-titletext"
                      onClick={goTo}
                    >
                      {name}
                    </Link>
                    {variantText ? (
                      <p className="zivo-bag-glance-optionvar">{variantText}</p>
                    ) : null}
                    {!pendingDetails && item.isInvalid ? (
                      <p className="zivo-bag-glance-bulletin">
                        {t("bag.entryBad")}
                      </p>
                    ) : !soldOut && !pendingDetails && item.saleNotStarted ? (
                      <p className="zivo-bag-glance-bulletin">
                        {t("bag.markdownWaiting")}
                      </p>
                    ) : null}
                    <div className="zivo-bag-glance-asideinfo">
                      {soldOut ? (
                        <p className="zivo-bag-glance-bulletin">
                          {t("bag.awayAmongInventory")}
                        </p>
                      ) : !blocked ? (
                        <div className="zivo-bag-glance-units">
                          <IconButton
                            size="small"
                            onClick={() => void updateQuantity(item.id, -1)}
                            disabled={
                              savingQuantity ||
                              item.stock === undefined ||
                              item.quantity <= 1
                            }
                          >
                            -
                          </IconButton>
                          <span className="zivo-units-show">
                            {item.quantity}
                          </span>
                          <IconButton
                            size="small"
                            onClick={() => void updateQuantity(item.id, 1)}
                            disabled={
                              savingQuantity ||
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
                        </div>
                      ) : (
                        <span>× {item.quantity}</span>
                      )}
                      {!blocked && price > 0 ? (
                        <span className="zivo-bag-glance-costs">
                          <span className="zivo-bag-glance-cost">
                            {formatPrice(
                              multiplyMoney(salePrice || price, item.quantity),
                            )}
                          </span>
                          {salePrice ? (
                            <span className="zivo-bag-glance-cost-priorcost">
                              {formatPrice(multiplyMoney(price, item.quantity))}
                            </span>
                          ) : null}
                        </span>
                      ) : null}
                      <IconButton
                        className="zivo-bag-glance-drop"
                        size="small"
                        aria-label={tFront("shared.drop")}
                        onClick={() => void removeItem(item.id)}
                      >
                        <DeleteOutlinedIcon fontSize="small" />
                      </IconButton>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <footer className="zivo-bag-glance-basebar">
        {showSkeleton ? (
          <div className="zivo-bag-glance-bones-basebar" aria-hidden="true">
            <div className="zivo-bones-chunk zivo-bag-glance-bones-ctl" />
            <div className="zivo-bones-chunk zivo-bag-glance-bones-ctl" />
          </div>
        ) : (
          <>
            {items.length > 0 && subtotal > 0 ? (
              <div className="zivo-bag-glance-partialsum">
                <span>{t("bag.linesum")}</span>
                <strong>{formatPrice(subtotal)}</strong>
              </div>
            ) : null}
            <div className="zivo-bag-glance-basebar-acts">
              {items.length > 0 ? (
                <Button
                  variant="contained"
                  fullWidth
                  disabled={!canCheckout}
                  onClick={handleCheckout}
                >
                  {t("bag.settle")}
                </Button>
              ) : null}
              <Button
                component={Link}
                href="/cart"
                variant={items.length > 0 ? "outlined" : "contained"}
                fullWidth
                onClick={goTo}
              >
                {t("bag.lookatBag")}
              </Button>
            </div>
          </>
        )}
      </footer>
    </Drawer>
  );

  return (
    <>
      {drawer}
      <LoginRequiredDialog
        open={showLoginDialog}
        locale={locale}
        onClose={() => setShowLoginDialog(false)}
      />
    </>
  );
}
