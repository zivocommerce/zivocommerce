"use client";

import { Link } from "@/i18n/routing";
import NextImage from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { Card, CardContent, IconButton } from "@mui/material";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import FavoriteIcon from "@mui/icons-material/Favorite";
import AddIcon from "@mui/icons-material/Add";
import ArrowForwardIcon from "@mui/icons-material/ArrowForward";
import { useState, useEffect } from "react";
import SuccessToast from "../common/SuccessToast";
import LoginRequiredDialog from "@/components/common/LoginRequiredDialog";
import { rememberCurrentPathForLogin } from "@/utils/requireAuth";
import { addToCart } from "@/services/cartService";
import { addToWishlist, removeFromWishlist } from "@/services/wishlistService";
import { notifyCartUpdated } from "@/utils/cartEvents";
import { formatMoney } from "@/utils/money";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";
import { isExternalFulfillment } from "@/config/fulfillment";
import type { ProductTagDisplay } from "@/utils/productHelper";

interface ProductCardProps {
  name: string;
  slug: string;
  price: number;
  salePrice?: number;
  /** Show "from" / localized "from" prefix when the product has multiple variants */
  priceFrom?: boolean;
  image: string;
  hoverImage?: string;
  tags?: ProductTagDisplay[];
  onAddToCart: (slug: string) => void;
  needsPicker?: boolean;
  onOpenPicker?: (slug: string) => void;
  isWishlisted?: boolean;
  onWishlistChange?: (slug: string, wishlisted: boolean) => void;
  variantId?: string;
  stock?: number;
  fulfillmentType?: string | null;
}

export default function ProductCard({
  slug,
  name,
  price,
  salePrice,
  priceFrom = false,
  image,
  hoverImage,
  tags,
  needsPicker = false,
  onOpenPicker,
  isWishlisted = false,
  onWishlistChange,
  variantId,
  stock = 0,
  fulfillmentType,
}: ProductCardProps) {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const { currency } = useStoreCommerce();
  const formatPrice = (amount: number) => formatMoney(amount, currency, locale);
  const [mediaHovered, setMediaHovered] = useState(false);
  const [showSuccessSnackbar, setShowSuccessSnackbar] = useState(false);
  const [showLoginAlert, setShowLoginAlert] = useState(false);
  const [wishlisted, setWishlisted] = useState(isWishlisted);
  const [wishlistBusy, setWishlistBusy] = useState(false);
  const [cartBusy, setCartBusy] = useState(false);

  useEffect(() => {
    setWishlisted(isWishlisted);
  }, [isWishlisted]);

  const productUrl = `/product/${slug}`;
  const isOnSale = Boolean(salePrice && salePrice < price);
  const isExternal = isExternalFulfillment(fulfillmentType);
  const inStock = stock > 0;
  const effectivePrice = isOnSale && salePrice != null ? salePrice : price;
  /** No stored amount; checkout would reject it. */
  const hasPrice = effectivePrice > 0;
  const formattedPrice = formatPrice(effectivePrice);
  const priceLabel = !hasPrice
    ? t("shelfitem.costOffline")
    : priceFrom
      ? t("shelfitem.costSince", { price: formattedPrice })
      : formattedPrice;

  const soldOut = !inStock && !isExternal;
  const statusBadges: Array<{ key: string; label: string; tone: string }> = [];
  if (!soldOut && isOnSale && salePrice != null) {
    const percentOff = Math.round((1 - salePrice / price) * 100);
    statusBadges.push({
      key: "sale",
      label:
        percentOff >= 1
          ? t("shelfitem.dealRatioChip", { value: percentOff })
          : t("shelfitem.uponMarkdown"),
      tone: "sale",
    });
  }

  const visibleTags = (tags ?? []).slice(0, 2);

  const handleWishlist = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (needsPicker) {
      onOpenPicker?.(slug);
      return;
    }
    if (wishlistBusy) return;

    const next = !wishlisted;
    setWishlisted(next);
    onWishlistChange?.(slug, next);
    setWishlistBusy(true);

    try {
      const result = next
        ? await addToWishlist(slug, variantId || "")
        : await removeFromWishlist(slug, variantId || "");
      if (!result.success) {
        setWishlisted(!next);
        onWishlistChange?.(slug, !next);
        const err = String(result.error ?? "");
        if (
          err.includes("UserUnAuthenticated") ||
          err.toLowerCase().includes("not authenticated")
        ) {
          rememberCurrentPathForLogin();
          setShowLoginAlert(true);
        }
      }
    } catch {
      setWishlisted(!next);
      onWishlistChange?.(slug, !next);
      rememberCurrentPathForLogin();
      setShowLoginAlert(true);
    } finally {
      setWishlistBusy(false);
    }
  };

  const handleAddToCart = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (needsPicker) {
      onOpenPicker?.(slug);
      return;
    }
    if (cartBusy || isExternal || !inStock || !hasPrice) return;

    setCartBusy(true);
    setShowSuccessSnackbar(true);
    notifyCartUpdated({ delta: 1 });

    const result = await addToCart(slug, variantId || "", 1);
    setCartBusy(false);

    if (!result.success) {
      setShowSuccessSnackbar(false);
      notifyCartUpdated({ delta: -1 });
    }
  };

  return (
    <Card
      className={`zivo-shelf-tile zivo-pile-tile${soldOut ? " zivo-shelf-tile--gone" : ""}`}
      elevation={0}
    >
      <Link
        href={productUrl}
        className="zivo-shelf-tile-tapzone"
        aria-label={name}
      />
      <div
        className={`zivo-shelf-tile__photo zivo-pile-tile__photo${hoverImage ? " zivo-shelf-tile-photoarea--with-float" : ""}${mediaHovered && hoverImage ? " zivo-flag-floating" : ""}${soldOut ? " zivo-shelf-tile-photoarea--gone" : ""}`}
        onMouseEnter={() => setMediaHovered(true)}
        onMouseLeave={() => setMediaHovered(false)}
      >
        <IconButton
          className={`zivo-shelf-tile-savelist${wishlisted ? " zivo-flag-lit" : ""}`}
          size="small"
          aria-label={t("mast.savelist")}
          disabled={wishlistBusy}
          onClick={handleWishlist}
        >
          {wishlisted ? (
            <FavoriteIcon fontSize="inherit" />
          ) : (
            <FavoriteBorderIcon fontSize="inherit" />
          )}
        </IconButton>

        <NextImage
          src={image}
          alt={name}
          fill
          sizes="(max-width: 768px) 50vw, 25vw"
          className="zivo-shelf-tile-photo zivo-shelf-tile-photo--mainish"
          style={{ objectFit: "cover" }}
        />
        {hoverImage ? (
          <NextImage
            src={hoverImage}
            alt=""
            fill
            sizes="(max-width: 768px) 50vw, 25vw"
            className="zivo-shelf-tile-photo zivo-shelf-tile-photo--float"
            style={{ objectFit: "cover" }}
            aria-hidden
          />
        ) : null}
        {soldOut ? (
          <span className="zivo-shelf-tile-gone-caption">
            {t("shelfitem.awayAmongInventory")}
          </span>
        ) : null}
      </div>

      <CardContent className="zivo-shelf-tile-core zivo-pile-tile__core">
        <div className="zivo-shelf-tile-asideinfo">
          <h3 className="zivo-shelf-tile-titletext">{name}</h3>
          {(statusBadges.length > 0 || visibleTags.length > 0) && (
            <div className="zivo-shelf-tile-labeltags">
              {statusBadges.map((badge) => (
                <span
                  key={badge.key}
                  className={`zivo-shelf-tile-chipmark-v2 zivo-shelf-tile-chipmark${badge.tone}`}
                >
                  {badge.label}
                </span>
              ))}
              {visibleTags.map((tag, i) =>
                tag.slug ? (
                  <Link
                    key={tag.slug}
                    href={`/tags/${tag.slug}`}
                    className="zivo-shelf-tile-chipmark-v2"
                    onClick={(event) => event.stopPropagation()}
                  >
                    {tag.name}
                  </Link>
                ) : (
                  <span
                    key={`${tag.name}-${i}`}
                    className="zivo-shelf-tile-chipmark-v2"
                  >
                    {tag.name}
                  </span>
                ),
              )}
            </div>
          )}
        </div>

        <div className="zivo-shelf-tile-basebar">
          <div className="zivo-shelf-tile-cost-rank">
            <span className="zivo-shelf-tile-cost">{priceLabel}</span>
            {inStock && isOnSale && hasPrice ? (
              <span className="zivo-shelf-tile-cost-priorcost">
                {formatPrice(price)}
              </span>
            ) : null}
          </div>
          {isExternal ? (
            <IconButton
              className="zivo-shelf-tile-insert"
              size="small"
              component={Link}
              href={productUrl}
              aria-label={t("shelfitem.lookatSpec")}
            >
              <ArrowForwardIcon fontSize="inherit" />
            </IconButton>
          ) : inStock && hasPrice ? (
            <IconButton
              className="zivo-shelf-tile-insert"
              size="small"
              aria-label={t("shelfitem.putInBag")}
              disabled={cartBusy}
              onClick={handleAddToCart}
            >
              <AddIcon fontSize="inherit" />
            </IconButton>
          ) : null}
        </div>
      </CardContent>

      <SuccessToast
        message={t("shelfitem.placedInBag")}
        show={showSuccessSnackbar}
        onClose={() => setShowSuccessSnackbar(false)}
      />
      <LoginRequiredDialog
        open={showLoginAlert}
        locale={locale}
        message={t("savelist.signinNeeded")}
        onClose={() => setShowLoginAlert(false)}
      />
    </Card>
  );
}
