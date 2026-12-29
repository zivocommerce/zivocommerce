"use client";

import { useState } from "react";
import { Box, Button, Popover, Stack, Typography } from "@mui/material";
import { useLocale, useTranslations } from "next-intl";
import { resolveLocalizedText } from "@/i18n/locales";
import {
  resolveEffectivePrice,
  type PromotionRecord,
} from "@/lib/kit/resolveEffectivePrice";
import { formatMoney } from "@/utils/money";

type Props = {
  productSlug: string;
  variantId?: string;
  price: number;
  currency: string;
  campaigns: PromotionRecord[];
  showOriginal?: boolean;
};

export default function VariantPrice({
  productSlug,
  variantId,
  price,
  currency,
  campaigns,
  showOriginal = true,
}: Props) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const t = useTranslations("admin");
  const locale = useLocale();
  const params = { productSlug, variantId, price, at: new Date() };
  const offers = campaigns
    .flatMap((p) => {
      const result = resolveEffectivePrice({ ...params, promotions: [p] });
      return result.appliedPromotion
        ? [
            {
              id: p.id,
              name: resolveLocalizedText(p.name, locale),
              price: result.effectivePrice,
              priority: p.priority ?? 0,
            },
          ]
        : [];
    })
    .sort((a, b) => a.price - b.price || b.priority - a.priority);
  const best = offers[0];
  const money = (n: number) => formatMoney(n, currency);
  return (
    <Box sx={{ fontVariantNumeric: "tabular-nums", lineHeight: 1.25 }}>
      <Typography
        component="div"
        variant="body2"
        sx={{
          fontWeight: 650,
          whiteSpace: "nowrap",
          color: best ? "var(--admin-primary)" : "text.primary",
        }}
      >
        {money(best?.price ?? price)}
      </Typography>
      {best && showOriginal && (
        <Typography
          component="del"
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", whiteSpace: "nowrap" }}
        >
          {money(price)}
        </Typography>
      )}
      {offers.length > 1 && (
        <>
          <Button
            type="button"
            size="small"
            aria-expanded={!!anchor}
            onClick={(e) => {
              e.stopPropagation();
              setAnchor(e.currentTarget);
            }}
            sx={{
              p: 0,
              minWidth: 0,
              fontSize: 12,
              lineHeight: 1.5,
              textTransform: "none",
            }}
          >
            {t("marketing.activeOffers", { count: offers.length })}
          </Button>
          <Popover
            open={!!anchor}
            anchorEl={anchor}
            onClose={() => setAnchor(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
          >
            <Stack spacing={1} sx={{ p: 2, maxWidth: 360 }}>
              <Typography variant="subtitle2">
                {t("marketing.lowestWins")}
              </Typography>
              {offers.map((offer, i) => (
                <Box
                  key={offer.id ?? i}
                  sx={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: 2,
                    justifyContent: "space-between",
                  }}
                >
                  <Typography variant="body2">
                    {offer.name}
                    {i === 0 && (
                      <Box
                        component="span"
                        sx={{ ml: 1, color: "primary.main", fontSize: 12 }}
                      >
                        {t("marketing.appliedOffer")}
                      </Box>
                    )}
                  </Typography>
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: i === 0 ? 650 : 400,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {money(offer.price)}
                  </Typography>
                </Box>
              ))}
            </Stack>
          </Popover>
        </>
      )}
    </Box>
  );
}
