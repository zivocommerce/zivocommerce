"use client";
import { useAdminError } from "@/components/admin/AdminErrorProvider";
import VariantDiscount, { useItemPromotions } from "./VariantDiscount";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  TextField,
  Box,
  Typography,
  FormControl,
  FormControlLabel,
  InputLabel,
  Select,
  MenuItem,
  InputAdornment,
  Switch,
} from "@mui/material";
import {
  getAdminProductRelations,
  quickEditAdminVariants,
} from "@/lib/admin/gen3Products";
import AdminLoading from "@/components/admin/AdminLoading";
import { useTranslations } from "next-intl";
import { OUT_OF_STOCK_REASONS } from "@/lib/product/outOfStockReason";
import { parseJsonField } from "@/i18n/locales";
import { readCurrencyPriceInput } from "@/lib/pricing/resolveEffectivePrice";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

interface QuickEditVariantDialogProps {
  open: boolean;
  productSlug: string;
  productName: string;
  currency: string;
  onClose: () => void;
  onSuccess: () => void;
}

interface VariantData {
  id: string;
  sku: string;
  variantName?: string;
  price: string;
  stock: number;
  soldIndividually: boolean;
  originalStock: number;
  outOfStockReason: string;
  outOfStockMessage: Record<string, string>;
}

const REASON_LABEL_KEYS: Record<(typeof OUT_OF_STOCK_REASONS)[number], string> =
  {
    SEASONAL: "products.outOfStockReasonSeasonal",
    RESTOCKING_SOON: "products.outOfStockReasonRestockingSoon",
    NO_CAPACITY: "products.outOfStockReasonNoCapacity",
    DISCONTINUED: "products.outOfStockReasonDiscontinued",
    OTHER: "products.outOfStockReasonOther",
  };

function serializeOutOfStockMessage(
  message: Record<string, string>,
): Record<string, string> | null {
  const cleaned: Record<string, string> = {};
  for (const [lang, text] of Object.entries(message)) {
    const trimmed = text?.trim();
    if (trimmed) cleaned[lang] = trimmed;
  }
  return Object.keys(cleaned).length > 0 ? cleaned : null;
}

export default function QuickEditVariantDialog({
  open,
  productSlug,
  productName,
  currency,
  onClose,
  onSuccess,
}: QuickEditVariantDialogProps) {
  const reportAdminError = useAdminError();
  const t = useTranslations("admin");
  const deals = useItemPromotions(open);
  const [variants, setVariants] = useState<VariantData[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && productSlug) {
      loadVariants();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, productSlug]);

  const loadVariants = async () => {
    setLoading(true);
    try {
      const { variants: allVariants } =
        await getAdminProductRelations(productSlug);

      const variantData = allVariants.map((v) => {
        const messageObj = parseJsonField<Record<string, string>>(
          v.outOfStockMessage,
        );

        return {
          id: v.id,
          sku: v.sku || "",
          variantName: v.variantName ?? "",
          price: readCurrencyPriceInput(v.price, currency),
          stock: v.stock || 0,
          soldIndividually: v.soldIndividually === true,
          originalStock: v.stock || 0,
          outOfStockReason: v.outOfStockReason || "",
          outOfStockMessage: messageObj || {},
        };
      });

      setVariants(variantData);
    } catch (error) {
      console.error("load variants failed:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
      await quickEditAdminVariants(
        productSlug,
        variants.map((variant) => ({
          id: variant.id,
          price: variant.price,
          stock: variant.stock === variant.originalStock ? null : variant.stock,
          expected_stock:
            variant.stock === variant.originalStock
              ? null
              : variant.originalStock,
          sold_individually: variant.soldIndividually,
          out_of_stock_reason: variant.outOfStockReason || null,
          out_of_stock_message: serializeOutOfStockMessage(
            variant.outOfStockMessage,
          ),
        })),
      );
      onSuccess();
      onClose();
    } catch (error) {
      console.error("save failed:", error);
      reportAdminError(
        t("common.saveFailed") + " — " + t("common.pleaseRetry"),
      );
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  const updateVariant = (
    index: number,
    field: keyof VariantData,
    value: string | number | boolean | Record<string, string>,
  ) => {
    const updated = [...variants];
    updated[index] = { ...updated[index], [field]: value };
    setVariants(updated);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>{t("products.quickEditTitle", { productName })}</DialogTitle>
      <DialogContent>
        {loading ? (
          <AdminLoading variant="section" />
        ) : (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2, pt: 1 }}>
            {variants.map((variant, index) => (
              <Box
                key={variant.id}
                sx={{
                  p: 2,
                  border: "1px solid #e0e0e0",
                  borderRadius: 1,
                }}
              >
                <Typography variant="subtitle2" gutterBottom>
                  {variant.variantName && variant.variantName + " · "}SKU:{" "}
                  {variant.sku}
                </Typography>
                <Box sx={{ display: "flex", gap: 1, mt: 1 }}>
                  <TextField
                    label={t("products.price")}
                    type="number"
                    size="small"
                    value={variant.price}
                    onChange={(e) =>
                      updateVariant(index, "price", e.target.value)
                    }
                    fullWidth
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            {currency}
                          </InputAdornment>
                        ),
                      },
                    }}
                  />
                  <VariantDiscount
                    sku={variant.sku}
                    slug={productSlug}
                    id={variant.id}
                    price={variant.price}
                    currency={currency}
                    deals={deals}
                  />
                  <TextField
                    label={t("products.stock")}
                    type="number"
                    size="small"
                    value={variant.stock}
                    onChange={(e) =>
                      updateVariant(
                        index,
                        "stock",
                        parseInt(e.target.value) || 0,
                      )
                    }
                    fullWidth
                  />
                </Box>
                <FormControlLabel
                  sx={{ mt: 1, alignItems: "flex-start" }}
                  control={
                    <Switch
                      checked={variant.soldIndividually}
                      onChange={(e) =>
                        updateVariant(
                          index,
                          "soldIndividually",
                          e.target.checked,
                        )
                      }
                    />
                  }
                  label={
                    <Box>
                      <Typography variant="body2">
                        {t("products.soldIndividually")}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {t("products.soldIndividuallyHelper")}
                      </Typography>
                    </Box>
                  }
                />
                <FormControl fullWidth size="small" sx={{ mt: 1.5 }}>
                  <InputLabel id={`quick-oos-reason-${variant.id}`}>
                    {t("products.outOfStockReason")}
                  </InputLabel>
                  <Select
                    labelId={`quick-oos-reason-${variant.id}`}
                    label={t("products.outOfStockReason")}
                    value={variant.outOfStockReason}
                    onChange={(e) =>
                      updateVariant(index, "outOfStockReason", e.target.value)
                    }
                  >
                    <MenuItem value="">
                      {t("products.outOfStockReasonNone")}
                    </MenuItem>
                    {OUT_OF_STOCK_REASONS.map((code) => (
                      <MenuItem key={code} value={code}>
                        {t(REASON_LABEL_KEYS[code])}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
                <TextField
                  label={t("products.outOfStockMessage", { lang: "EN" })}
                  size="small"
                  value={variant.outOfStockMessage?.en || ""}
                  onChange={(e) =>
                    updateVariant(index, "outOfStockMessage", {
                      ...variant.outOfStockMessage,
                      en: e.target.value,
                    })
                  }
                  fullWidth
                  multiline
                  minRows={2}
                  sx={{ mt: 1.5 }}
                  helperText={t("products.outOfStockMessageHelper")}
                />
              </Box>
            ))}
          </Box>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          {t("common.cancel")}
        </Button>
        <Button
          onClick={handleSave}
          variant="contained"
          disabled={loading || saving}
        >
          {saving ? t("common.saving") : t("common.save")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
