"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";
import VariantPrice from "./VariantPrice";
import { Box, Button, Typography } from "@mui/material";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { resolveLocalizedText } from "@/i18n/locales";
import {
  listAdminPromotions,
  type AdminPromotion,
} from "@/lib/admin/gen3Promotions";
import {
  getPromotionStatusMeta,
  isItemPercentagePromotion,
} from "@/lib/admin/promotionStatus";
import { resolveEffectivePrice } from "@/lib/pricing/resolveEffectivePrice";
import { formatMoney } from "@/utils/money";

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { setDefaultVariantOffer } from "@/lib/admin/gen3Promotions";
import {
  computePromotionPrice,
  type VariantRule,
} from "@/lib/kit/resolveEffectivePrice";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";

export function useItemPromotions(enabled = true) {
  const [rows, setRows] = useState<AdminPromotion[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let version = 0;
    const reload = () => {
      const request = ++version;
      listAdminPromotions()
        .then((data) => {
          if (request === version) {
            setRows(data.filter(isItemPercentagePromotion));
            setFailed(false);
          }
        })
        .catch(() => {
          if (request === version) setFailed(true);
        });
    };
    reload();
    const channel = new BroadcastChannel("catalog-promotions");
    channel.onmessage = reload;
    window.addEventListener("focus", reload);
    const timer = window.setInterval(
      () => setRows((old) => old && [...old]),
      30000,
    );
    return () => {
      version++;
      channel.close();
      window.removeEventListener("focus", reload);
      window.clearInterval(timer);
    };
  }, [enabled]);
  return { rows, failed };
}

type OfferProps = {
  slug?: string;
  id?: string;
  sku: string;
  price: string;
  currency: string;
  deals: ReturnType<typeof useItemPromotions>;
};

export default function VariantDiscount({
  slug,
  id,
  sku,
  price,
  currency,
  deals,
}: OfferProps) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const [draft, setDraft] = useState<{
    original: VariantRule | null;
    kind: VariantRule["discountType"];
    value: string;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  if (!slug || !id)
    return (
      <Typography variant="caption">{t("marketing.saveFirst")}</Typography>
    );
  if (deals.failed)
    return <AdminErrorDialog message={t("common.loadFailed")} />;
  if (!deals.rows) return <span>…</span>;
  const campaign = deals.rows.find((p) => p.discountType === "VARIANT_RULES");
  const campaignName =
    (campaign && resolveLocalizedText(campaign.name, locale)) ||
    t("marketing.defaultOffers");
  const status = campaign ? getPromotionStatusMeta(campaign).status : "invalid";
  const current =
    campaign?.variantRules?.[id] ??
    campaign?.variantRules?.["product:" + slug] ??
    null;
  const other = resolveEffectivePrice({
    productSlug: slug,
    variantId: id,
    price,
    promotions: deals.rows.filter((p) => p.id !== campaign?.id),
  });
  const otherPrice = other.effectivePrice;
  const rule: VariantRule = {
    discountType: draft?.kind ?? "FIXED_PRICE",
    discountValue: Number(draft?.value),
  };
  const preview = computePromotionPrice(Number(price), rule);
  const valid =
    preview !== null &&
    preview > 0 &&
    preview < Number(price) &&
    Number.isFinite(rule.discountValue) &&
    Number(rule.discountValue.toFixed(2)) === rule.discountValue;
  const money = (amount: number) => formatMoney(amount, currency);
  const save = async (next: VariantRule | null) => {
    if (!draft || saving) return;
    setSaving(true);
    setError("");
    try {
      await setDefaultVariantOffer(id, next, draft.original);
      setDraft(null);
      await revalidateStorefront("promotions");
    } catch (e) {
      setError(
        t(
          (e as { code?: string }).code === "PT409"
            ? "marketing.staleCampaign"
            : "marketing.saveFailedRetry",
        ),
      );
    } finally {
      setSaving(false);
    }
  };
  return (
    <Box sx={{ minWidth: 120, flex: 1 }}>
      <Typography
        component="div"
        sx={{
          fontSize: 12,
          color: "var(--admin-text-secondary)",
          fontWeight: 500,
          mb: "6px",
          lineHeight: 1.3,
        }}
      >
        {t("products.currentPrice")}
      </Typography>
      <VariantPrice
        productSlug={slug}
        variantId={id}
        price={Number(price)}
        currency={currency}
        campaigns={deals.rows}
        showOriginal={false}
      />
      <Button
        type="button"
        size="small"
        sx={{ p: 0, minWidth: 0, fontSize: 12, textTransform: "none" }}
        disabled={!campaign || saving}
        onClick={() => {
          setError("");
          setDraft({
            original: current,
            kind: current?.discountType ?? "FIXED_PRICE",
            value: current ? String(current.discountValue) : "",
          });
        }}
      >
        {t(current ? "marketing.editOffer" : "marketing.setDiscount")}
      </Button>
      {draft && (
        <Dialog
          open
          onClose={() => {
            if (!saving) setDraft(null);
          }}
          fullWidth
          maxWidth="xs"
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
              e.preventDefault();
              if (valid) void save(rule);
            }
          }}
        >
          <DialogTitle>{campaignName}</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ pt: 0.5 }}>
              <Box>
                <Typography variant="subtitle2">{sku}</Typography>
                <Typography variant="body2">
                  {t("products.price")} · {money(Number(price))}
                </Typography>
              </Box>
              <ToggleButtonGroup
                exclusive
                fullWidth
                size="small"
                disabled={saving}
                value={draft.kind}
                onChange={(_, kind) => {
                  if (kind)
                    setDraft({
                      ...draft,
                      kind,
                      value:
                        draft.original && kind === draft.original.discountType
                          ? String(draft.original.discountValue)
                          : "",
                    });
                }}
              >
                <ToggleButton value="FIXED_PRICE">
                  {t("marketing.offerPrice")}
                </ToggleButton>
                <ToggleButton value="FIXED_AMOUNT">
                  {t("marketing.reduceBy")}
                </ToggleButton>
                <ToggleButton value="PERCENTAGE">
                  {t("marketing.discountPercent")}
                </ToggleButton>
              </ToggleButtonGroup>
              <TextField
                type="number"
                autoFocus
                disabled={saving}
                label={
                  draft.kind === "PERCENTAGE"
                    ? t("marketing.discountPercent")
                    : t(
                        draft.kind === "FIXED_AMOUNT"
                          ? "marketing.reduceBy"
                          : "marketing.offerPrice",
                      ) +
                      " (" +
                      currency +
                      ")"
                }
                value={draft.value}
                onChange={(e) => setDraft({ ...draft, value: e.target.value })}
                slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
                error={!!draft.value && !valid}
                helperText={
                  draft.value && !valid
                    ? t("marketing.offerInvalid")
                    : draft.kind === "PERCENTAGE"
                      ? t("marketing.discountPercentHelper")
                      : undefined
                }
              />
              {valid && (
                <Stack spacing={0.5}>
                  <Typography sx={{ fontWeight: 600 }}>
                    {t("marketing.offerSavedPrice")} ·{" "}
                    {money(
                      status === "ongoing"
                        ? Math.min(preview, otherPrice)
                        : otherPrice,
                    )}
                  </Typography>
                  {other.appliedPromotion && (
                    <Typography variant="caption" color="text.secondary">
                      {t("marketing.otherOffer", {
                        name: resolveLocalizedText(
                          other.appliedPromotion.name,
                          locale,
                        ),
                        price: money(otherPrice),
                      })}
                    </Typography>
                  )}
                </Stack>
              )}
              {status !== "ongoing" && (
                <Typography variant="caption">
                  {campaignName} · {t(`marketing.status.${status}`)}
                </Typography>
              )}
              {error && (
                <AdminErrorDialog
                  message={error}
                  onClose={() => setError("")}
                />
              )}
            </Stack>
          </DialogContent>
          <DialogActions>
            {draft.original && (
              <Button
                color="error"
                sx={{ mr: "auto" }}
                disabled={saving}
                onClick={() => void save(null)}
              >
                {t("marketing.removeOffer")}
              </Button>
            )}
            <Button disabled={saving} onClick={() => setDraft(null)}>
              {t("common.cancel")}
            </Button>
            <Button
              variant="contained"
              disabled={!valid || saving}
              onClick={() => void save(rule)}
            >
              {t(saving ? "common.saving" : "common.save")}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
}
