"use client";
import VariantDiscount, { useItemPromotions } from "./VariantDiscount";

import {
  Box,
  TextField,
  Button,
  Paper,
  IconButton,
  FormControlLabel,
  Switch,
  Typography,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  FormHelperText,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Divider,
  InputAdornment,
} from "@mui/material";
import { CloudUpload, Delete, ExpandMore } from "@mui/icons-material";
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import KeyValueInput from "../../product/KeyValueInput";
import { stripExternalLinkSchemes } from "@/config/fulfillment";
import { OUT_OF_STOCK_REASONS } from "@/lib/product/outOfStockReason";
import type { LanguageOption } from "@/i18n/locales";
import LocaleFieldTabs, {
  localeTabLabel,
} from "@/components/admin/LocaleFieldTabs";
import LocalizedTextField from "@/components/admin/LocalizedTextField";
import {
  findKeyValueReference,
  formatKeyValueReferenceHint,
  hasRealKeyValueRows,
  isKeyValueFilled,
  scaffoldKeyValueDisplay,
  useSectionLocale,
} from "@/components/admin/useSectionLocale";

export interface Variant {
  id?: string;
  sku: string;
  variantName?: string;
  price: string;
  stock: number;
  soldIndividually?: boolean;
  outOfStockReason?: string;
  outOfStockMessage?: Record<string, string>;
  externalLink?: string;
  attributes: Record<string, Record<string, string>>;
  /** Newly selected files (not yet uploaded) */
  newImages?: File[];
  newImagePreviews?: string[];
  /** Existing storage keys + CDN preview URLs */
  existingImageKeys?: string[];
  existingImageUrls?: string[];
}

interface ProductVariantsProps {
  productSlug?: string;
  languages: LanguageOption[];
  /** Store currency shown on the price fields. One amount, not per language. */
  currency: string;
  hasVariants: boolean;
  setHasVariants: (hasVariants: boolean) => void;
  variants: Variant[];
  setVariants: (variants: Variant[]) => void;
  fulfillmentType?: string;
}

const REASON_LABEL_KEYS: Record<(typeof OUT_OF_STOCK_REASONS)[number], string> =
  {
    SEASONAL: "products.outOfStockReasonSeasonal",
    RESTOCKING_SOON: "products.outOfStockReasonRestockingSoon",
    NO_CAPACITY: "products.outOfStockReasonNoCapacity",
    DISCONTINUED: "products.outOfStockReasonDiscontinued",
    OTHER: "products.outOfStockReasonOther",
  };

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <Typography
      variant="caption"
      sx={{
        display: "block",
        mb: 1,
        fontWeight: 700,
        letterSpacing: "0.04em",
        textTransform: "uppercase",
        color: "text.secondary",
      }}
    >
      {children}
    </Typography>
  );
}

type VariantCardProps = {
  productSlug?: string;
  deals: ReturnType<typeof useItemPromotions>;
  languages: LanguageOption[];
  currency: string;
  variant: Variant;
  index: number;
  hasVariants: boolean;
  canDelete: boolean;
  showExternalLink: boolean;
  onUpdate: (patch: Partial<Variant>) => void;
  onDelete: () => void;
};

function VariantCard({
  productSlug,
  deals,
  languages,
  currency,
  variant,
  index,
  hasVariants,
  canDelete,
  showExternalLink,
  onUpdate,
  onDelete,
}: VariantCardProps) {
  const t = useTranslations("admin");
  const [attrLang, setAttrLang] = useSectionLocale(languages);

  const attrFilledByLang = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const lang of languages) {
      map[lang.code] = isKeyValueFilled(variant.attributes?.[lang.code]);
    }
    return map;
  }, [languages, variant.attributes]);

  const attrReference = useMemo(
    () => findKeyValueReference(languages, variant.attributes || {}, attrLang),
    [languages, variant.attributes, attrLang],
  );

  const showAttrTranslateHint =
    Boolean(attrReference) &&
    !hasRealKeyValueRows(variant.attributes?.[attrLang]);

  const attrDisplayValue = useMemo(
    () =>
      scaffoldKeyValueDisplay(
        variant.attributes?.[attrLang],
        attrReference?.pairs.length ?? 1,
      ),
    [variant.attributes, attrLang, attrReference],
  );

  const previewUrls = [
    ...(variant.existingImageUrls || []),
    ...(variant.newImagePreviews || []),
  ];
  const titleSku = variant.sku?.trim();

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 0,
        overflow: "hidden",
        borderRadius: 2,
        bgcolor: "background.paper",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          px: 2,
          py: 1.25,
          bgcolor: "rgba(96, 165, 250, 0.1)",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="subtitle2" noWrap sx={{ fontWeight: 700 }}>
            {variant.variantName?.trim() ||
              t("products.variantCardTitle", { n: index + 1 })}
            {titleSku ? ` · ${titleSku}` : ""}
          </Typography>
        </Box>
        {canDelete && (
          <Button
            size="small"
            color="error"
            variant="outlined"
            onClick={onDelete}
            sx={{
              flexShrink: 0,
              bgcolor: "background.paper",
              "&:hover": { bgcolor: "rgba(211, 47, 47, 0.04)" },
            }}
          >
            {t("products.deleteVariant")}
          </Button>
        )}
      </Box>

      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: 2.5,
          p: 2,
        }}
      >
        <Box>
          <SectionLabel>{t("products.variantSalesSection")}</SectionLabel>
          <Box
            sx={{
              display: "grid",
              gap: 1.5,
              gridTemplateColumns: {
                xs: "1fr",
                sm: "1fr 1fr",
                md: "1.3fr 1.3fr 1fr 1.2fr 0.8fr",
              },
            }}
          >
            <TextField
              label={t("products.variantName")}
              value={variant.variantName ?? ""}
              onChange={(e) => onUpdate({ variantName: e.target.value })}
              size="small"
              fullWidth
              slotProps={{ htmlInput: { maxLength: 120 } }}
            />
            <TextField
              label={t("products.skuCode")}
              value={variant.sku}
              onChange={(e) => onUpdate({ sku: e.target.value })}
              required
              size="small"
              fullWidth
            />
            <TextField
              label={t("products.price")}
              type="number"
              value={variant.price}
              onChange={(e) => onUpdate({ price: e.target.value })}
              required
              size="small"
              fullWidth
              slotProps={{
                htmlInput: { step: "0.01", min: "0" },
                input: {
                  startAdornment: (
                    <InputAdornment position="start">{currency}</InputAdornment>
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
              value={variant.stock}
              onChange={(e) => onUpdate({ stock: Number(e.target.value) })}
              size="small"
              fullWidth
              slotProps={{ htmlInput: { min: "0" } }}
            />
          </Box>
          <FormControlLabel
            sx={{ mt: 1, alignItems: "flex-start" }}
            control={
              <Switch
                checked={variant.soldIndividually === true}
                onChange={(e) =>
                  onUpdate({ soldIndividually: e.target.checked })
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
          {showExternalLink ? (
            <TextField
              label={t("products.externalLink")}
              value={stripExternalLinkSchemes(variant.externalLink)}
              onChange={(e) =>
                onUpdate({
                  externalLink: stripExternalLinkSchemes(e.target.value),
                })
              }
              helperText={t("products.externalLinkHelper")}
              size="small"
              fullWidth
              sx={{
                mt: 1.5,
                "& .MuiOutlinedInput-root": {
                  pl: 0,
                  overflow: "hidden",
                  alignItems: "stretch",
                },
                "& .MuiInputAdornment-root": {
                  height: "auto",
                  maxHeight: "none",
                  m: 0,
                  px: 1.5,
                  bgcolor: (theme) =>
                    theme.palette.mode === "dark"
                      ? "rgba(255,255,255,0.12)"
                      : theme.palette.grey[100],
                  borderRight: "1px solid",
                  borderColor: "divider",
                  color: "text.primary",
                },
                "& .MuiOutlinedInput-input": {
                  pl: 1.5,
                },
              }}
              placeholder="s.click.example.com/item"
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start" disablePointerEvents>
                      https://
                    </InputAdornment>
                  ),
                },
              }}
            />
          ) : null}
        </Box>

        <Box>
          <SectionLabel>
            {languages.length > 1
              ? t("products.variantAttrsSection", {
                  lang: localeTabLabel(attrLang),
                })
              : t("products.variantAttrsSectionPlain")}
          </SectionLabel>
          {hasVariants && (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {t("products.variantAttrsHelper")}
            </Typography>
          )}
          {showAttrTranslateHint && attrReference ? (
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{
                display: "block",
                mb: 1,
                px: 1,
                py: 0.75,
                borderRadius: 1,
                bgcolor: "action.hover",
              }}
            >
              {t("products.keyValueTranslateHint", {
                count: attrReference.pairs.length,
                lang: localeTabLabel(attrReference.lang),
                sample: formatKeyValueReferenceHint(attrReference),
              })}
            </Typography>
          ) : null}
          <KeyValueInput
            label={
              languages.length > 1
                ? t("products.variantAttributesLabel", {
                    lang: localeTabLabel(attrLang),
                  })
                : t("products.variantAttributesLabelPlain")
            }
            labelEnd={
              <LocaleFieldTabs
                languages={languages}
                value={attrLang}
                onChange={setAttrLang}
                filledByLang={attrFilledByLang}
              />
            }
            value={attrDisplayValue}
            onChange={(value) =>
              onUpdate({
                attributes: {
                  ...variant.attributes,
                  [attrLang]: value,
                },
              })
            }
          />
        </Box>

        <Box>
          <SectionLabel>{t("products.variantImagesSection")}</SectionLabel>
          <Button
            component="label"
            variant="outlined"
            size="small"
            startIcon={<CloudUpload />}
          >
            {t("products.uploadVariantImage")}
            <input
              type="file"
              hidden
              accept="image/*"
              multiple
              onChange={(e) => {
                const files = Array.from(e.target.files || []);
                if (files.length === 0) return;
                const previews = files.map((file) => URL.createObjectURL(file));
                onUpdate({
                  newImages: [...(variant.newImages || []), ...files],
                  newImagePreviews: [
                    ...(variant.newImagePreviews || []),
                    ...previews,
                  ],
                });
                e.target.value = "";
              }}
            />
          </Button>
          {previewUrls.length > 0 && (
            <Box sx={{ display: "flex", gap: 1, mt: 1.5, flexWrap: "wrap" }}>
              {previewUrls.map((preview, imgIndex) => (
                <Box
                  key={`${preview}-${imgIndex}`}
                  sx={{ position: "relative" }}
                >
                  <Box
                    component="img"
                    src={preview}
                    alt=""
                    sx={{
                      width: 64,
                      height: 64,
                      objectFit: "cover",
                      borderRadius: 1,
                      border: "1px solid",
                      borderColor: "divider",
                      bgcolor: "grey.50",
                      display: "block",
                    }}
                  />
                  <IconButton
                    size="small"
                    sx={{
                      position: "absolute",
                      top: -8,
                      right: -8,
                      bgcolor: "background.paper",
                      boxShadow: 1,
                    }}
                    onClick={() => {
                      const existingCount =
                        variant.existingImageKeys?.length || 0;
                      if (imgIndex < existingCount) {
                        onUpdate({
                          existingImageKeys: (
                            variant.existingImageKeys || []
                          ).filter((_, i) => i !== imgIndex),
                          existingImageUrls: (
                            variant.existingImageUrls || []
                          ).filter((_, i) => i !== imgIndex),
                        });
                      } else {
                        const newIndex = imgIndex - existingCount;
                        onUpdate({
                          newImages: (variant.newImages || []).filter(
                            (_, i) => i !== newIndex,
                          ),
                          newImagePreviews: (
                            variant.newImagePreviews || []
                          ).filter((_, i) => i !== newIndex),
                        });
                      }
                    }}
                  >
                    <Delete fontSize="small" />
                  </IconButton>
                </Box>
              ))}
            </Box>
          )}
        </Box>

        <Divider />

        <Accordion
          disableGutters
          elevation={0}
          sx={{
            bgcolor: "grey.50",
            border: "1px solid",
            borderColor: "divider",
            borderRadius: "8px !important",
            "&:before": { display: "none" },
            overflow: "hidden",
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMore />}
            sx={{
              px: 1.5,
              minHeight: 44,
              "& .MuiAccordionSummary-content": { my: 0.75 },
            }}
          >
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ fontWeight: 600 }}
            >
              {t("products.variantSoldOutSection")}
            </Typography>
          </AccordionSummary>
          <AccordionDetails sx={{ px: 1.5, pt: 0.5, pb: 1.5 }}>
            <Box
              sx={{
                display: "flex",
                flexDirection: "column",
                gap: 1.5,
              }}
            >
              <FormControl fullWidth size="small">
                <InputLabel id={`oos-reason-${index}`}>
                  {t("products.outOfStockReason")}
                </InputLabel>
                <Select
                  labelId={`oos-reason-${index}`}
                  label={t("products.outOfStockReason")}
                  value={variant.outOfStockReason || ""}
                  onChange={(e) =>
                    onUpdate({
                      outOfStockReason: e.target.value || undefined,
                    })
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
                <FormHelperText>
                  {t("products.outOfStockReasonHelper")}
                </FormHelperText>
              </FormControl>
              <LocalizedTextField
                languages={languages}
                label={t("products.outOfStockMessage", { lang: "·" }).replace(
                  /\s*[（(]·[）)]\s*/g,
                  "",
                )}
                values={variant.outOfStockMessage || {}}
                onChange={(outOfStockMessage) =>
                  onUpdate({ outOfStockMessage })
                }
                multiline
                rows={2}
                size="small"
                helperText={t("products.outOfStockMessageHelper")}
              />
            </Box>
          </AccordionDetails>
        </Accordion>
      </Box>
    </Paper>
  );
}

export default function ProductVariants({
  productSlug,
  languages,
  currency,
  hasVariants,
  setHasVariants,
  variants,
  setVariants,
  fulfillmentType,
}: ProductVariantsProps) {
  const deals = useItemPromotions(Boolean(productSlug));
  const t = useTranslations("admin");

  const updateVariant = (index: number, patch: Partial<Variant>) => {
    const next = [...variants];
    next[index] = { ...next[index], ...patch };
    setVariants(next);
  };

  const storedVariants = variants.filter((variant) => variant.id);
  const showStoredDuplicates = !hasVariants && storedVariants.length > 1;
  const visibleVariants = showStoredDuplicates ? storedVariants : variants;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          px: 0.5,
        }}
      >
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            {hasVariants || showStoredDuplicates
              ? t("products.variantSection")
              : t("products.basicInfoSection")}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {showStoredDuplicates
              ? t("products.extraVariantsHint")
              : t("products.enableMultiVariantHelper")}
          </Typography>
        </Box>
        <FormControlLabel
          control={
            <Switch
              checked={hasVariants}
              onChange={(e) => {
                const enabled = e.target.checked;
                setHasVariants(enabled);
                // Drop unsaved extra rows when multi-variant is turned off.
                // Rows already stored stay visible so they can be deleted.
                if (!enabled && variants.length > 1) {
                  const persisted = variants.filter((variant) => variant.id);
                  if (persisted.length <= 1) {
                    setVariants(variants.slice(0, 1));
                  }
                }
              }}
            />
          }
          label={t("products.enableMultiVariant")}
        />
      </Box>

      {visibleVariants.map((variant) => {
        const index = variants.indexOf(variant);
        return (
          <VariantCard
            productSlug={productSlug}
            deals={deals}
            key={variant.id || index}
            languages={languages}
            currency={currency}
            variant={variant}
            index={index}
            hasVariants={hasVariants}
            canDelete={
              variants.length > 1 && (hasVariants || Boolean(variant.id))
            }
            showExternalLink={fulfillmentType === "EXTERNAL"}
            onUpdate={(patch) => updateVariant(index, patch)}
            onDelete={() =>
              setVariants(variants.filter((item) => item !== variant))
            }
          />
        );
      })}

      {hasVariants && (
        <Button
          variant="outlined"
          onClick={() =>
            setVariants([
              ...variants,
              {
                sku: "",
                price: "",
                stock: 0,
                attributes: {},
                outOfStockMessage: {},
                existingImageKeys: [],
                existingImageUrls: [],
                newImages: [],
                newImagePreviews: [],
              },
            ])
          }
        >
          {t("products.addVariant")}
        </Button>
      )}
    </Box>
  );
}
