"use client";

import { useEffect, useState } from "react";
import { Dialog, DialogContent, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useLocale, useTranslations } from "next-intl";
import ProductDetailClient from "@/app/[locale]/product/[slug]/ProductDetailClient";
import ProductInfo from "@/components/user/product/ProductInfo";
import type { ProductDetail } from "@/lib/data/product";
import { storefrontPortal } from "@/utils/storefrontPortal";
import "@/styles/frontend/default/zivo/pages/user/products/ProductDetail.css";

export type QuickAddPreview = {
  name: string;
  price: number;
  salePrice?: number;
  image?: string;
  brandName?: string;
};

export default function QuickAddDialog({
  slug,
  preview,
  open,
  onClose,
}: {
  slug: string | null;
  preview?: QuickAddPreview | null;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open || !slug) return;
    const controller = new AbortController();
    let cancelled = false;
    setProduct(null);
    setFailed(false);
    setLoading(true);

    const params = new URLSearchParams({ slug, locale });
    fetch(`/api/product?${params}`, {
      signal: controller.signal,
      cache: "no-store",
    })
      .then(async (response) => {
        if (!response.ok) throw new Error(String(response.status));
        return (await response.json()) as ProductDetail;
      })
      .then((data) => {
        if (cancelled) return;
        if (!data?.slug || !Array.isArray(data.variants)) {
          setFailed(true);
          return;
        }
        setProduct(data);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        if (!cancelled) setFailed(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [open, slug, locale]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="lg"
      scroll="paper"
      className="zivo-sheet zivo-swift-insert-sheet"
      container={storefrontPortal}
      aria-labelledby="zivo-swift-insert-headingtext"
      sx={{ zIndex: 1400 }}
    >
      <IconButton
        className="zivo-swift-insert-sheet-shut"
        aria-label={t("shared.shut")}
        onClick={onClose}
        size="small"
      >
        <CloseIcon fontSize="small" />
      </IconButton>
      <DialogContent className="zivo-swift-insert-sheet-matter">
        {failed ? (
          <p className="zivo-swift-insert-sheet-fault" role="alert">
            {t("shared.fault")}
          </p>
        ) : null}
        {product ? (
          <div className="zivo-shelf-specsheet-matter">
            <ProductDetailClient
              product={product}
              locale={locale}
              showBuyNow={false}
              showShare={false}
              onAddedToCart={onClose}
            >
              <ProductInfo
                name={product.name}
                titleAs="h2"
                titleId="zivo-swift-insert-headingtext"
                brand={product.brand}
                categories={product.categories}
                tags={product.tags}
              />
            </ProductDetailClient>
          </div>
        ) : preview && !failed ? (
          <div className="zivo-shelf-specsheet-matter">
            <div className="zivo-shelf-photos">
              <div className="zivo-shelf-primaryzone-photo">
                {preview.image ? (
                  // Native img so the dialog copy is not held for the file.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={preview.image}
                    alt=""
                    decoding="async"
                    className="zivo-shelf-shot-still"
                  />
                ) : null}
              </div>
            </div>
            <div className="zivo-shelf-facts">
              <ProductInfo
                name={preview.name}
                titleAs="h2"
                titleId="zivo-swift-insert-headingtext"
                brand={
                  preview.brandName ? { name: preview.brandName } : undefined
                }
                categories={[]}
                tags={[]}
              />
              {loading ? (
                <div className="zivo-swift-insert-waiting" aria-busy="true">
                  <span className="zivo-a11y-clip">{t("shared.waiting")}</span>
                  <div
                    className="zivo-swift-insert-waiting-choiceitems"
                    aria-hidden="true"
                  >
                    <span className="zivo-bones-chunk" />
                    <span className="zivo-bones-chunk" />
                    <span className="zivo-bones-chunk" />
                  </div>
                  <span className="zivo-bones-chunk zivo-swift-insert-waiting-ctl" />
                </div>
              ) : null}
            </div>
          </div>
        ) : loading ? (
          <div className="zivo-swift-insert-bones" aria-busy="true">
            <span className="zivo-a11y-clip">{t("shared.waiting")}</span>
            <div className="zivo-bones-chunk zivo-swift-insert-bones-photo" />
            <div className="zivo-swift-insert-bones-text">
              <div className="zivo-bones-chunk zivo-swift-insert-bones-stroke" />
              <div className="zivo-bones-chunk zivo-swift-insert-bones-stroke zivo-swift-insert-bones-stroke--brief" />
              <div className="zivo-bones-chunk zivo-swift-insert-bones-ctl" />
            </div>
          </div>
        ) : (
          <h2
            id="zivo-swift-insert-headingtext"
            className="zivo-swift-insert-sheet-caption"
          >
            {t("shelfitem.putInBag")}
          </h2>
        )}
      </DialogContent>
    </Dialog>
  );
}
