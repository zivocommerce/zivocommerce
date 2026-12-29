"use client";

import { Button, CircularProgress, IconButton } from "@mui/material";
import { Add, Remove, Favorite, FavoriteBorder } from "@mui/icons-material";
import { useTranslations } from "next-intl";

interface ProductActionsProps {
  quantity: number;
  maxStock: number;
  isWishlisted: boolean;
  canBuyNow: boolean;
  canAddToCart: boolean;
  /** Request in flight. Keeps the add-to-cart label; does not look sold out. */
  addingToCart?: boolean;
  unavailableLabel?: string;
  /** Extra customer-facing explanation when unavailable (e.g. custom OOS message) */
  unavailableDetail?: string;
  onQuantityChange: (change: number) => void;
  onWishlistToggle: () => void;
  buyNowBusy?: boolean;
  onBuyNow: () => void;
  onAddToCart: (e: React.MouseEvent<HTMLButtonElement>) => void;
  /** Affiliate / partner checkout: details stay here, purchase opens this URL. */
  isExternal?: boolean;
  externalHref?: string | null;
  onExternalNavigate?: () => void;
  /** Dialogs hide Buy Now, so Add to Cart is the filled primary action. */
  addToCartPrimary?: boolean;
}

export default function ProductActions({
  quantity,
  maxStock,
  isWishlisted,
  canBuyNow,
  canAddToCart,
  addingToCart = false,
  unavailableLabel,
  unavailableDetail,
  buyNowBusy = false,
  onQuantityChange,
  onWishlistToggle,
  onBuyNow,
  onAddToCart,
  isExternal = false,
  externalHref,
  onExternalNavigate,
  addToCartPrimary = false,
}: ProductActionsProps) {
  const t = useTranslations("frontend");

  if (isExternal) {
    return (
      <div className="zivo-shelf-acts">
        <div className="zivo-units-savelist-rank">
          <IconButton
            onClick={onWishlistToggle}
            className="zivo-savelist-ctl"
            size="large"
          >
            {isWishlisted ? <Favorite color="error" /> : <FavoriteBorder />}
          </IconButton>
        </div>
        {externalHref ? (
          <Button
            variant="contained"
            size="large"
            className="zivo-take-present-ctl"
            component="a"
            href={externalHref}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onExternalNavigate?.()}
          >
            {t("shelfitem.takeOutside")}
          </Button>
        ) : (
          <Button
            variant="contained"
            size="large"
            className="zivo-take-present-ctl"
            disabled
          >
            {unavailableLabel || t("shelfitem.takeOutsideOffline")}
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="zivo-shelf-acts">
      <div className="zivo-units-savelist-rank">
        <div className="zivo-units-chooser">
          <IconButton
            onClick={() => onQuantityChange(-1)}
            disabled={quantity <= 1}
            size="small"
          >
            <Remove />
          </IconButton>
          <span className="zivo-units-show">{quantity}</span>
          <IconButton
            onClick={() => onQuantityChange(1)}
            disabled={quantity >= maxStock}
            size="small"
          >
            <Add />
          </IconButton>
        </div>
        <IconButton
          onClick={onWishlistToggle}
          className="zivo-savelist-ctl"
          size="large"
        >
          {isWishlisted ? <Favorite color="error" /> : <FavoriteBorder />}
        </IconButton>
      </div>
      {canBuyNow && (
        <Button
          variant="contained"
          size="large"
          className="zivo-take-present-ctl"
          disabled={buyNowBusy}
          onClick={onBuyNow}
          startIcon={
            buyNowBusy ? (
              <CircularProgress size={16} color="inherit" />
            ) : undefined
          }
        >
          {buyNowBusy ? t("shared.waiting") : t("shelfitem.takePresently")}
        </Button>
      )}
      <Button
        variant={addToCartPrimary && canAddToCart ? "contained" : "outlined"}
        size="large"
        disabled={!canAddToCart || addingToCart}
        className="zivo-insert-toward-bag-ctl"
        onClick={onAddToCart}
        startIcon={
          addingToCart ? (
            <CircularProgress size={16} color="inherit" />
          ) : undefined
        }
      >
        {!canAddToCart
          ? unavailableLabel || t("shelfitem.awayAmongInventory")
          : t("shelfitem.putInBag")}
      </Button>
      {!canAddToCart && unavailableDetail ? (
        <p className="zivo-shelf-offline-specsheet">{unavailableDetail}</p>
      ) : null}
    </div>
  );
}
