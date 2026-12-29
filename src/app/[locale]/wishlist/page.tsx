"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@mui/material";
import { Link } from "@/i18n/routing";
import WishlistSkeleton from "@/components/user/skeleton/WishlistSkeleton";
import SuccessToast from "@/components/common/SuccessToast";
import { addToCart } from "@/services/cartService";
import { useWishlistItems } from "./hooks/useWishlistItems";
import { wishlistPageFlags } from "./hooks/wishlistPageFlags";
import WishlistItem from "./components/WishlistItem";
import PageHero from "@/components/common/PageHero";

export default function WishlistPage() {
  const t = useTranslations("bill");
  const shop = useTranslations("frontend");
  const {
    authStatus,
    error,
    wishlistItems,
    loading,
    hasMore,
    removeItem,
    updateNoteLocal,
    saveNote,
    loadMore,
  } = useWishlistItems();
  const flags = wishlistPageFlags(loading, wishlistItems.length, hasMore);
  const [showToast, setShowToast] = useState(false);

  const handleAddToCart = async (productSlug: string, variantId: string) => {
    const result = await addToCart(productSlug, variantId, 1);
    if (result.success) {
      setShowToast(true);
    }
  };

  return (
    <div className="zivo-savelist-screen">
      <PageHero title={t("savelist.heading")} />
      <div className="zivo-savelist-holder">
        {error && <p role="alert">{shop("gate.visitReloadMissed")}</p>}
        {authStatus === "unauthenticated" ? (
          <Button component={Link} href="/login">
            {shop("gate.enterInside")}
          </Button>
        ) : loading && wishlistItems.length === 0 ? (
          <WishlistSkeleton count={3} />
        ) : flags.showEmpty ? (
          <div className="zivo-savelist-vacant">
            <p>{t("savelist.vacant")}</p>
            <Button variant="contained" component={Link} href="/products">
              {t("bag.headBrowsing")}
            </Button>
          </div>
        ) : (
          <div className="zivo-savelist-entries">
            {wishlistItems.map((item) => (
              <WishlistItem
                key={item.id}
                item={item}
                onRemove={removeItem}
                onNoteChange={updateNoteLocal}
                onNoteSave={saveNote}
                onAddToCart={() =>
                  handleAddToCart(item.productSlug, item.variantId)
                }
              />
            ))}
          </div>
        )}
        {flags.showCount && (
          <div className="zivo-savelist-basebar-tally">
            {t(hasMore ? "savelist.listingEntries" : "savelist.sumallEntries", {
              count: wishlistItems.length,
            })}
          </div>
        )}
        {flags.showMore && (
          <div className="zivo-savelist-fetch-extra-enclose">
            <Button variant="outlined" onClick={loadMore} disabled={loading}>
              {t("savelist.revealExtra")}
            </Button>
          </div>
        )}
      </div>
      <SuccessToast
        message={t("savelist.placedInBagOk")}
        show={showToast}
        onClose={() => setShowToast(false)}
      />
    </div>
  );
}
