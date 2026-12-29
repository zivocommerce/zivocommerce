"use client";

import { localizedPath } from "@/i18n/localizedPath";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import { Alert } from "@mui/material";
import ProductImageGallery from "@/components/user/product/ProductImageGallery";
import ProductVariantSelector from "@/components/user/product/ProductVariantSelector";
import ProductActions from "@/components/user/product/ProductActions";
import ProductPrice from "@/components/user/product/ProductPrice";
import ProductPromotionHint from "@/components/user/product/ProductPromotionHint";
import SuccessToast from "@/components/common/SuccessToast";
import { addToCart } from "@/services/cartService";
import {
  addToWishlist,
  removeFromWishlist,
  checkIsWishlisted,
} from "@/services/wishlistService";
import { notifyCartUpdated } from "@/utils/cartEvents";
import { saveCheckoutItems } from "@/utils/checkoutHelper";
import {
  isUserAuthenticated,
  prepareLoginRedirect,
  rememberCurrentPathForLogin,
} from "@/utils/requireAuth";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";
import LoginRequiredDialog from "@/components/common/LoginRequiredDialog";
import ReferralPageShare from "@/components/common/ReferralPageShare";
import ProductSaleCountdown from "@/components/user/product/ProductSaleCountdown";
import type { ProductDetail, Variant } from "@/lib/data/product";
import type { ProductOffer } from "@/lib/data/productOffer";
import { localeToLang, resolveLocalizedRecord } from "@/i18n/locales";
import { isOutOfStockReason } from "@/lib/product/outOfStockReason";
import { maxQuantityPerOrder } from "@/lib/product/soldIndividually";
import { pickCheapestVariant } from "@/lib/product/pickCheapestVariant";
import { resolveVariantSelection } from "@/lib/product/resolveVariantSelection";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";
import {
  isExternalFulfillment,
  sanitizeExternalLink,
} from "@/config/fulfillment";
import { trackExternalClick } from "@/utils/visitorTrackingClient";
import { galleryForSelection } from "@/lib/product/galleryForSelection";

function initialSelectedVariant(product: ProductDetail): Variant | null {
  if (!product.variants.length) return null;
  return pickCheapestVariant(product.variants) ?? product.variants[0];
}

function initialSelectedAttributes(
  product: ProductDetail,
  lang: string,
): Record<string, string> {
  const variant = initialSelectedVariant(product);
  if (!variant) return {};
  const attrs = resolveLocalizedRecord(variant.attributes, lang);
  if (Object.keys(attrs).length > 0) return attrs;
  return { __variantId: variant.id };
}

const OOS_REASON_I18N: Record<string, string> = {
  SEASONAL: "shelfitem.awayAmongInventoryCausePeriodic",
  RESTOCKING_SOON: "shelfitem.awayAmongInventoryCauseRefillingShortly",
  NO_CAPACITY: "shelfitem.awayAmongInventoryCauseNoneRoom",
  DISCONTINUED: "shelfitem.awayAmongInventoryCauseRetired",
  OTHER: "shelfitem.awayAmongInventoryCauseElse",
};

export default function ProductDetailClient({
  product,
  locale,
  children,
  showBuyNow = true,
  showShare = true,
  onAddedToCart,
}: {
  product: ProductDetail;
  locale: string;
  children?: React.ReactNode;
  showBuyNow?: boolean;
  showShare?: boolean;
  onAddedToCart?: () => void;
}) {
  const t = useTranslations("frontend");
  const router = useRouter();
  const lang = localeToLang(locale);
  const { currency, guestCheckoutEnabled } = useStoreCommerce();

  const [quantity, setQuantity] = useState(1);
  const [isWishlisted, setIsWishlisted] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<Variant | null>(() =>
    initialSelectedVariant(product),
  );
  const [selectedAttributes, setSelectedAttributes] = useState<
    Record<string, string>
  >(() => initialSelectedAttributes(product, lang));
  const [showWishlistLoginDialog, setShowWishlistLoginDialog] = useState(false);
  const [showCheckoutLoginDialog, setShowCheckoutLoginDialog] = useState(false);
  const [showSuccessToast, setShowSuccessToast] = useState(false);
  const [cartError, setCartError] = useState("");
  const [cartBusy, setCartBusy] = useState(false);
  const [buyNowBusy, setBuyNowBusy] = useState(false);
  const [offer, setOffer] = useState<ProductOffer | null>(null);
  const [offerNonce, setOfferNonce] = useState(0);

  useEffect(() => {
    setOffer(null);
  }, [product.slug, locale]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    const params = new URLSearchParams({ slug: product.slug, locale });
    fetch(`/api/product-offer?${params}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: ProductOffer | null) => {
        if (!cancelled && Array.isArray(data?.variants)) setOffer(data);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError")
          return;
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [product.slug, locale, offerNonce]);

  const variants = useMemo(() => {
    if (!offer) return product.variants;
    const byId = new Map(offer.variants.map((row) => [row.id, row]));
    return product.variants.flatMap((variant) => {
      const row = byId.get(variant.id);
      if (!row) return [];
      return [
        {
          ...variant,
          price: row.price,
          salePrice: row.salePrice,
          stock: row.stock,
          soldIndividually: row.soldIndividually,
          outOfStockReason: row.outOfStockReason,
          outOfStockMessage: row.outOfStockMessage,
          appliedPromotion: row.appliedPromotion,
          externalLink: row.externalLink,
        },
      ];
    });
  }, [offer, product.variants]);

  const isPurchasable = offer?.isPurchasable ?? product.isPurchasable;
  const saleStartAt = offer ? offer.saleStartAt : product.saleStartAt;
  const formattedSaleStart = offer
    ? offer.saleStartAtLabel
    : (product.saleStartAtLabel ?? null);
  const fulfillmentType = offer?.fulfillmentType ?? product.fulfillmentType;
  const isExternal = isExternalFulfillment(fulfillmentType);
  const selectedLive = !offer
    ? selectedVariant
    : selectedVariant
      ? (variants.find((variant) => variant.id === selectedVariant.id) ?? null)
      : null;
  const externalHref = isExternal
    ? isPurchasable
      ? sanitizeExternalLink(selectedLive?.externalLink)
      : null
    : undefined;
  const quantityCap = selectedLive
    ? maxQuantityPerOrder(selectedLive.soldIndividually, selectedLive.stock)
    : 0;
  const orderQuantity =
    quantityCap > 0 ? Math.min(quantity, quantityCap) : quantity;
  const hasStock = !!selectedLive && selectedLive.stock > 0;
  const hasStorePrice = !!selectedLive && selectedLive.price > 0;
  const canPurchase = isExternal
    ? isPurchasable
    : isPurchasable && hasStock && hasStorePrice;
  const saleScheduled = !isPurchasable && !!saleStartAt && !!formattedSaleStart;
  const galleryImages = galleryForSelection(
    selectedVariant?.images,
    product.images,
    product.hasVariants,
  );

  useEffect(() => {
    if (!cartError) return;
    const timer = setTimeout(() => setCartError(""), 4000);
    return () => clearTimeout(timer);
  }, [cartError]);

  const handleSaleCountdownExpired = useCallback(() => {
    setOfferNonce((nonce) => nonce + 1);
    router.refresh();
  }, [router]);

  // Default to cheapest in-stock variant (aligned with list "from" price)
  useEffect(() => {
    if (!product.variants.length) return;
    const defaultVariant =
      pickCheapestVariant(product.variants) ?? product.variants[0];
    setSelectedVariant(defaultVariant);
    const attrs = resolveLocalizedRecord(defaultVariant.attributes, lang);
    if (Object.keys(attrs).length > 0) {
      setSelectedAttributes(attrs);
    } else {
      setSelectedAttributes({ __variantId: defaultVariant.id });
    }
  }, [product, lang]);

  useEffect(() => {
    if (!offer) return;
    if (
      selectedVariant &&
      variants.some((variant) => variant.id === selectedVariant.id)
    ) {
      return;
    }
    const next = pickCheapestVariant(variants) ?? variants[0] ?? null;
    setSelectedVariant(next);
    if (!next) return;
    const attrs = resolveLocalizedRecord(next.attributes, lang);
    setSelectedAttributes(
      Object.keys(attrs).length > 0 ? attrs : { __variantId: next.id },
    );
  }, [offer, variants, selectedVariant, lang]);

  const { status: wishlistAuth, userId } = useGen3Session();
  useEffect(() => {
    let active = true;
    if (!selectedVariant || wishlistAuth !== "authenticated") {
      setIsWishlisted(false);
      return;
    }
    checkIsWishlisted(product.slug, selectedVariant.id)
      .then((saved) => {
        if (active) setIsWishlisted(saved);
      })
      .catch(() => {
        if (active) setIsWishlisted(false);
      });
    return () => {
      active = false;
    };
  }, [product.slug, selectedVariant, wishlistAuth, userId]);

  const handleWishlistToggle = async () => {
    if (!selectedVariant) return;
    const next = !isWishlisted;
    setIsWishlisted(next);
    const result = next
      ? await addToWishlist(product.slug, selectedVariant.id)
      : await removeFromWishlist(product.slug, selectedVariant.id);
    if (result.success) return;
    setIsWishlisted(!next);
    const err = String(result.error ?? "");
    if (
      err.includes("UserUnAuthenticated") ||
      err.toLowerCase().includes("not authenticated")
    ) {
      rememberCurrentPathForLogin();
      setShowWishlistLoginDialog(true);
    }
  };

  const handleAddToCart = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!selectedVariant || !canPurchase || cartBusy) return;
    const addQuantity = orderQuantity;
    setCartBusy(true);
    setCartError("");
    setShowSuccessToast(true);
    notifyCartUpdated({ delta: addQuantity });
    const result = await addToCart(
      product.slug,
      selectedVariant.id,
      addQuantity,
    );
    setCartBusy(false);
    if (result.success) {
      setQuantity(1);
      onAddedToCart?.();
      return;
    }
    setShowSuccessToast(false);
    notifyCartUpdated({ delta: -addQuantity });
    if (result.error === "SALE_NOT_STARTED") {
      setCartError(t("shelfitem.markdownUnBegun"));
      return;
    }
    if (result.error === "EXTERNAL_PRODUCT") {
      setCartError(t("shelfitem.outsideSettleBarred"));
      return;
    }
    if (result.error === "SOLD_INDIVIDUALLY") {
      setCartError(t("shelfitem.goneSingly"));
      return;
    }
    setCartError(t("shelfitem.putInBagMissed"));
  };

  const handleBuyNow = async () => {
    if (!selectedLive || !canPurchase || buyNowBusy) return;
    setBuyNowBusy(true);
    startNavigationProgress();
    saveCheckoutItems([
      {
        id: `buy-now-${Date.now()}`,
        productSlug: product.slug,
        variantId: selectedLive.id,
        quantity: orderQuantity,
        product: {
          name: { [lang]: product.name, en: product.name },
          imageKeys: product.images.length > 0 ? [product.images[0]] : null,
          fulfillmentType: fulfillmentType ?? null,
        },
        variant: {
          price: { [currency]: selectedLive.price },
          salePrice: selectedLive.salePrice
            ? { [currency]: selectedLive.salePrice }
            : null,
          attributes: selectedAttributes,
        },
      },
    ]);
    const checkoutPath = localizedPath(locale, "/checkout");
    if ((await isUserAuthenticated()) || guestCheckoutEnabled) {
      router.push(checkoutPath);
      return;
    }
    completeNavigationProgress();
    setBuyNowBusy(false);
    prepareLoginRedirect(checkoutPath);
    setShowCheckoutLoginDialog(true);
  };

  const handleAttributeChange = (newAttrs: Record<string, string>) => {
    const next = resolveVariantSelection(variants, newAttrs, lang);
    setSelectedAttributes(next.attributes);
    setSelectedVariant(next.variant);
  };

  return (
    <>
      <ProductImageGallery
        images={galleryImages}
        productName={product.name}
        price={selectedLive?.price}
        salePrice={selectedLive?.salePrice}
      />

      <div className="zivo-shelf-facts">
        {children}
        {saleScheduled && saleStartAt && (
          <ProductSaleCountdown
            saleStartAt={saleStartAt}
            saleStartAtLabel={formattedSaleStart}
            onExpired={handleSaleCountdownExpired}
            className="zivo-shelf-markdown-timeremain-chunk"
          />
        )}
        {selectedLive && (
          <ProductPrice
            price={selectedLive.price}
            salePrice={selectedLive.salePrice}
            stock={selectedLive.stock}
          />
        )}
        {selectedLive?.soldIndividually ? (
          <p className="zivo-shelf-acquire-cap">{t("shelfitem.goneSingly")}</p>
        ) : null}
        {selectedLive?.appliedPromotion && (
          <ProductPromotionHint
            promotion={selectedLive.appliedPromotion}
            locale={locale}
          />
        )}
        <ProductVariantSelector
          variants={variants}
          hasVariants={product.hasVariants}
          selectedAttributes={selectedAttributes}
          onAttributeChange={handleAttributeChange}
          language={lang}
        />
        <ProductActions
          quantity={orderQuantity}
          maxStock={quantityCap}
          isWishlisted={isWishlisted}
          canBuyNow={showBuyNow && canPurchase}
          canAddToCart={canPurchase}
          addingToCart={cartBusy}
          unavailableLabel={(() => {
            if (saleScheduled) return t("shelfitem.markdownTimeremainShortly");
            if (isExternal) return t("shelfitem.takeOutsideOffline");
            if (hasStock && !hasStorePrice) {
              return t("shelfitem.costOffline");
            }
            const reason = selectedLive?.outOfStockReason;
            if (reason && isOutOfStockReason(reason)) {
              return t(OOS_REASON_I18N[reason]);
            }
            return t("shelfitem.awayAmongInventory");
          })()}
          unavailableDetail={
            !isExternal && !saleScheduled && !hasStock
              ? selectedLive?.outOfStockMessage
              : undefined
          }
          onQuantityChange={(change) =>
            setQuantity((p) =>
              Math.max(1, Math.min(p + change, Math.max(quantityCap, 1))),
            )
          }
          onWishlistToggle={handleWishlistToggle}
          buyNowBusy={buyNowBusy}
          onBuyNow={handleBuyNow}
          onAddToCart={handleAddToCart}
          addToCartPrimary={!showBuyNow}
          isExternal={isExternal}
          externalHref={isExternal ? externalHref : undefined}
          onExternalNavigate={() => {
            if (!externalHref) return;
            const variantLabel = Object.entries(selectedAttributes)
              .filter(([key]) => key !== "__variantId")
              .map(([, value]) => value.trim())
              .filter(Boolean)
              .join(" / ");
            trackExternalClick({
              productSlug: product.slug,
              href: externalHref,
              pathname:
                typeof window !== "undefined"
                  ? window.location.pathname
                  : localizedPath(locale, `/product/${product.slug}`),
              locale,
              variantId: selectedVariant?.id,
              variantLabel: variantLabel || selectedVariant?.sku,
            });
          }}
        />
        {showShare ? (
          <ReferralPageShare className="zivo-shelf-specsheet-passon" />
        ) : null}
      </div>

      <div className="zivo-shelf-specsheet-veils">
        <LoginRequiredDialog
          open={showWishlistLoginDialog}
          locale={locale}
          message={t("savelist.signinNeeded")}
          onClose={() => setShowWishlistLoginDialog(false)}
        />
        <LoginRequiredDialog
          open={showCheckoutLoginDialog}
          locale={locale}
          onClose={() => setShowCheckoutLoginDialog(false)}
        />
        <SuccessToast
          message={t("shelfitem.placedInBag")}
          show={showSuccessToast}
          onClose={() => setShowSuccessToast(false)}
        />
        {cartError && (
          <div
            role="alert"
            style={{
              position: "fixed",
              top: "40%",
              left: "50%",
              transform: "translate(-50%, -50%)",
              zIndex: 9999,
            }}
          >
            <Alert severity="warning" onClose={() => setCartError("")}>
              {cartError}
            </Alert>
          </div>
        )}
      </div>
    </>
  );
}
