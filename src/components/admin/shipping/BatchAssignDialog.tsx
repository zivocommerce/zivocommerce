"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Checkbox,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Box,
  TextField,
  MenuItem,
  Typography,
} from "@mui/material";
import { useTranslations } from "next-intl";
import type {
  ShippingVariant,
  ShippingTemplate,
} from "@/lib/shipping/gen3Shipping";
import type {
  AdminTaxonomyOption,
  listAdminProductIndex,
} from "@/lib/admin/gen3Products";
import {
  formatVariantAttributes,
  getPrimaryContentLanguage,
} from "@/i18n/locales";
import { shippingProductName } from "@/components/admin/shipping/shippingProductName";

type Product = Awaited<ReturnType<typeof listAdminProductIndex>>[number];

type BindingFilter = "all" | "unset" | "current" | "other";

interface Props {
  open: boolean;
  variants: ShippingVariant[];
  selectedVariants: Set<string>;
  templates: Map<string, ShippingTemplate>;
  products: Map<string, Product>;
  brands: Map<string, AdminTaxonomyOption>;
  currentTemplateId: string;
  currentTemplateName: string;
  assigning?: boolean;
  onClose: () => void;
  onToggle: (variantId: string) => void;
  onToggleAll: (checked: boolean, variantIds: string[]) => void;
  onAssign: () => void;
}

const getTemplateColor = (templateId: string) => {
  const colors = [
    "#ffcdd2",
    "#f8bbd0",
    "#e1bee7",
    "#c5cae9",
    "#bbdefb",
    "#b2dfdb",
    "#c8e6c9",
    "#fff9c4",
    "#ffecb3",
    "#ffccbc",
    "#d7ccc8",
    "#f5f5f5",
    "#b3e5fc",
    "#dcedc8",
    "#ffe082",
  ];
  let hash = 0;
  for (let i = 0; i < templateId.length; i++) {
    hash = templateId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
};

export default function BatchAssignDialog({
  open,
  variants,
  selectedVariants,
  templates,
  products,
  brands,
  currentTemplateId,
  currentTemplateName,
  assigning = false,
  onClose,
  onToggle,
  onToggleAll,
  onAssign,
}: Props) {
  const t = useTranslations("admin");
  const [query, setQuery] = useState("");
  const [binding, setBinding] = useState<BindingFilter>("all");
  const [brand, setBrand] = useState("all");

  useEffect(() => {
    if (!open) {
      setQuery("");
      setBinding("all");
      setBrand("all");
    }
  }, [open]);

  const rows = useMemo(() => {
    return variants.map((variant) => {
      const product = products.get(variant.productSlug);
      const productName = shippingProductName(product?.name);
      const brandSlug = product?.brandSlug?.trim() || "";
      const brandName = brandSlug
        ? shippingProductName(brands.get(brandSlug)?.name)
        : "";
      const attrDisplay =
        formatVariantAttributes(
          variant.attributes,
          getPrimaryContentLanguage(),
        ) ||
        variant.sku ||
        "-";
      return { variant, productName, attrDisplay, brandSlug, brandName };
    });
  }, [brands, products, variants]);

  const brandOptions = useMemo(() => {
    const bySlug = new Map<string, string>();
    let hasNone = false;
    for (const row of rows) {
      if (!row.brandSlug) {
        hasNone = true;
        continue;
      }
      const label =
        row.brandName && row.brandName !== "-" ? row.brandName : row.brandSlug;
      bySlug.set(row.brandSlug, label);
    }
    const options = [...bySlug.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, "zh"));
    return { options, hasNone };
  }, [rows]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter(
      ({ variant, productName, attrDisplay, brandSlug, brandName }) => {
        const templateId = variant.shippingTemplateId;
        if (brand !== "all") {
          if (brand === "__none__") {
            if (brandSlug) return false;
          } else if (brandSlug !== brand) {
            return false;
          }
        }
        if (binding === "unset" && templateId) return false;
        if (binding === "current" && templateId !== currentTemplateId) {
          return false;
        }
        if (
          binding === "other" &&
          (!templateId || templateId === currentTemplateId)
        ) {
          return false;
        }
        if (!needle) return true;
        const haystack =
          `${productName} ${brandName} ${variant.sku} ${attrDisplay}`.toLowerCase();
        return haystack.includes(needle);
      },
    );
  }, [binding, brand, currentTemplateId, query, rows]);

  const visibleIds = filtered.map(({ variant }) => variant.id);
  const selectedVisible = visibleIds.filter((id) =>
    selectedVariants.has(id),
  ).length;

  return (
    <Dialog
      open={open}
      onClose={assigning ? undefined : onClose}
      maxWidth="md"
      fullWidth
    >
      <DialogTitle>
        {t("shipping.batchAssignTitle", { templateName: currentTemplateName })}
      </DialogTitle>
      <DialogContent>
        <Box
          sx={{
            position: "sticky",
            top: 0,
            zIndex: 2,
            display: "flex",
            gap: 1.5,
            alignItems: "center",
            flexWrap: "wrap",
            py: 1.5,
            bgcolor: "var(--admin-card-bg)",
            borderBottom: 1,
            borderColor: "divider",
          }}
        >
          <TextField
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("shipping.variantSearch")}
            size="small"
            disabled={assigning}
            sx={{ flex: "1 1 220px" }}
          />
          <TextField
            select
            label={t("shipping.variantFilter")}
            value={binding}
            onChange={(event) =>
              setBinding(event.target.value as BindingFilter)
            }
            size="small"
            disabled={assigning}
            sx={{ flex: "0 0 168px" }}
          >
            <MenuItem value="all">{t("shipping.filterAll")}</MenuItem>
            <MenuItem value="unset">{t("shipping.filterUnset")}</MenuItem>
            <MenuItem value="current">{t("shipping.filterCurrent")}</MenuItem>
            <MenuItem value="other">{t("shipping.filterOther")}</MenuItem>
          </TextField>
          <TextField
            select
            label={t("shipping.brandFilter")}
            value={brand}
            onChange={(event) => setBrand(event.target.value)}
            size="small"
            disabled={assigning}
            sx={{ flex: "1 1 160px", maxWidth: 240 }}
          >
            <MenuItem value="all">{t("shipping.filterAllBrands")}</MenuItem>
            {brandOptions.hasNone ? (
              <MenuItem value="__none__">
                {t("shipping.filterNoBrand")}
              </MenuItem>
            ) : null}
            {brandOptions.options.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ flex: "0 0 auto" }}
          >
            {t("shipping.filterCount", {
              shown: filtered.length,
              total: variants.length,
            })}
          </Typography>
        </Box>

        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <Checkbox
                    checked={
                      visibleIds.length > 0 &&
                      selectedVisible === visibleIds.length
                    }
                    indeterminate={
                      selectedVisible > 0 && selectedVisible < visibleIds.length
                    }
                    disabled={assigning || visibleIds.length === 0}
                    onChange={(event) =>
                      onToggleAll(event.target.checked, visibleIds)
                    }
                  />
                </TableCell>
                <TableCell>{t("shipping.productName")}</TableCell>
                <TableCell>SKU</TableCell>
                <TableCell>{t("shipping.attributes")}</TableCell>
                <TableCell>{t("products.stock")}</TableCell>
                <TableCell>{t("shipping.currentTemplate")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    {t("shipping.filterEmpty")}
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map(({ variant, productName, attrDisplay }) => {
                  const template = variant.shippingTemplateId
                    ? templates.get(variant.shippingTemplateId)
                    : null;

                  return (
                    <TableRow key={variant.id}>
                      <TableCell padding="checkbox">
                        <Checkbox
                          checked={selectedVariants.has(variant.id)}
                          disabled={assigning}
                          onChange={() => onToggle(variant.id)}
                        />
                      </TableCell>
                      <TableCell>{productName}</TableCell>
                      <TableCell>{variant.sku}</TableCell>
                      <TableCell>{attrDisplay}</TableCell>
                      <TableCell>{variant.stock}</TableCell>
                      <TableCell>
                        {template ? (
                          <Chip
                            label={template.name}
                            size="small"
                            sx={{
                              bgcolor: getTemplateColor(template.id),
                              color: "#000",
                            }}
                          />
                        ) : (
                          <Chip label={t("shipping.notSet")} size="small" />
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={assigning}>
          {t("common.cancel")}
        </Button>
        <Button
          onClick={onAssign}
          variant="contained"
          disabled={selectedVariants.size === 0 || assigning}
          loading={assigning}
        >
          {assigning
            ? t("shipping.batchAssigning", { count: selectedVariants.size })
            : t("shipping.assignCount", { count: selectedVariants.size })}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
