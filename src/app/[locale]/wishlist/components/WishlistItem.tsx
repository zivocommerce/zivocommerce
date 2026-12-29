"use client";

import { localizedPath } from "@/i18n/localizedPath";

import { Button, IconButton } from "@mui/material";
import { useTranslations, useLocale } from "next-intl";
import Image from "next/image";
import { getCdnImageUrl } from "@/utils/cdn";

type JSONValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JSONValue }
  | JSONValue[];

interface WishlistItemProps {
  item: {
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
  };
  onRemove: (id: string) => void;
  onNoteChange: (id: string, note: string) => void;
  onNoteSave: (id: string, note: string) => void;
  onAddToCart: () => void;
}

import {
  formatVariantAttributes,
  resolveLocalizedFromLocale,
} from "@/i18n/locales";
import { trackExternalClick } from "@/utils/visitorTrackingClient";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";
import {
  parsePriceFromJson,
  type PriceJson,
} from "@/lib/pricing/resolveEffectivePrice";

export default function WishlistItem({
  item,
  onRemove,
  onNoteChange,
  onNoteSave,
  onAddToCart,
}: WishlistItemProps) {
  const t = useTranslations("bill");
  const tShop = useTranslations("frontend");
  const locale = useLocale();
  const { currency } = useStoreCommerce();
  const isExternal = Boolean(item.isExternal);

  const parsePrice = (d: JSONValue): number =>
    parsePriceFromJson(d as PriceJson, currency);
  const price = parsePrice(item.variant?.price ?? 0);
  const rawSale = item.variant?.salePrice
    ? parsePrice(item.variant.salePrice)
    : undefined;
  const salePrice = rawSale && rawSale < price ? rawSale : undefined;
  const inStock = (item.variant?.stock || 0) > 0;

  const productName =
    resolveLocalizedFromLocale(item.product?.name, locale) ||
    t("savelist.shelfitem");

  return (
    <div
      className={`zivo-savelist-entryitem ${item.isInvalid ? "zivo-savelist-entryitem-bad" : ""}`}
    >
      <div className="zivo-savelist-entryitem-photo">
        {item.product?.imageKeys?.[0] && (
          <Image
            src={getCdnImageUrl(item.product.imageKeys[0], productName)}
            alt={productName}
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
      <div className="zivo-savelist-entryitem-facts">
        <h3 className="zivo-savelist-entryitem-titletext">{productName}</h3>
        {item.isInvalid && (
          <p className="zivo-savelist-entryitem-bad-bulletin">
            {t("savelist.entryBad")}
          </p>
        )}
        {!item.isInvalid && !isExternal && (
          <div className="zivo-savelist-entryitem-inventory">
            {inStock
              ? t("savelist.insideInventory")
              : t("savelist.awayAmongInventory")}
          </div>
        )}
        {!item.isInvalid && (
          <input
            type="text"
            className="zivo-savelist-entryitem-remark"
            placeholder={t("savelist.memo")}
            value={item.note}
            onChange={(e) => onNoteChange(item.id, e.target.value)}
            maxLength={2000}
            onBlur={(e) => onNoteSave(item.id, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
            }}
          />
        )}
      </div>
      <div className="zivo-savelist-entryitem-cost">
        {!item.isInvalid &&
          (isExternal || inStock) &&
          (salePrice ? (
            <>
              <span className="zivo-savelist-entryitem-now-cost">
                ${salePrice}
              </span>
              <span className="zivo-savelist-entryitem-sourceorig-cost">
                ${price}
              </span>
            </>
          ) : (
            <span className="zivo-savelist-entryitem-now-cost">${price}</span>
          ))}
      </div>
      {!item.isInvalid &&
        (isExternal ? (
          item.externalHref ? (
            <Button
              variant="contained"
              className="zivo-savelist-insert-toward-bag-ctl"
              component="a"
              href={item.externalHref}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                if (!item.externalHref) return;
                trackExternalClick({
                  productSlug: item.productSlug,
                  href: item.externalHref,
                  pathname:
                    typeof window !== "undefined"
                      ? window.location.pathname
                      : localizedPath(locale, "/wishlist"),
                  locale,
                  variantId: item.variantId,
                  variantLabel: formatVariantAttributes(
                    item.variant?.attributes,
                    locale,
                    " / ",
                  ),
                });
              }}
            >
              {tShop("shelfitem.takeOutside")}
            </Button>
          ) : (
            <Button
              variant="contained"
              className="zivo-savelist-insert-toward-bag-ctl"
              disabled
            >
              {tShop("shelfitem.takeOutsideOffline")}
            </Button>
          )
        ) : (
          <Button
            variant="contained"
            className="zivo-savelist-insert-toward-bag-ctl"
            disabled={!inStock}
            onClick={onAddToCart}
          >
            {t("savelist.putInBag")}
          </Button>
        ))}
      <IconButton
        className="zivo-savelist-entryitem-drop"
        onClick={() => onRemove(item.id)}
      >
        ×
      </IconButton>
    </div>
  );
}
