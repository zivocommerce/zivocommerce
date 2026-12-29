"use client";

import {
  Box,
  TextField,
  MenuItem,
  FormControlLabel,
  Switch,
  Typography,
  Button,
} from "@mui/material";
import type { JSX } from "react";
import { useTranslations } from "next-intl";
import type { LanguageOption } from "@/i18n/locales";
import {
  resolveLocalizedText,
  getPrimaryContentLanguage,
} from "@/i18n/locales";
import LocalizedTextField from "@/components/admin/LocalizedTextField";
import { useSectionLocale } from "@/components/admin/useSectionLocale";

function catalogLabel(value: unknown, lang: string, slug: string): string {
  const parsed = typeof value === "string" ? safeJson(value) : value;
  const map =
    parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  const textAt = (key: string) => {
    const raw = map?.[key];
    return typeof raw === "string" ? raw.trim() : "";
  };
  if (map) {
    const keys = [lang];
    keys.push("en");
    for (const key of keys) {
      const text = textAt(key);
      if (text) return text;
    }
  }
  return resolveLocalizedText(parsed, lang) || slug;
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
}

interface ProductBasicInfoProps {
  languages: LanguageOption[];
  names: Record<string, string>;
  setNames: (names: Record<string, string>) => void;
  slug: string;
  setSlug: (slug: string) => void;
  /** When true, slug cannot be edited (edit product page). */
  slugReadOnly?: boolean;
  sortOrder: number;
  setSortOrder: (order: number) => void;
  isPublished: boolean;
  setIsPublished: (published: boolean) => void;
  fulfillmentType: string;
  setFulfillmentType: (value: string) => void;
  saleStartAt: string;
  setSaleStartAt: (value: string) => void;
  descriptions: Record<string, string>;
  setDescriptions: (descriptions: Record<string, string>) => void;
  categorySlug: string;
  setCategorySlug: (slug: string) => void;
  brandSlug: string;
  setBrandSlug: (slug: string) => void;
  categories: any[];
  brands: any[];
  tags: any[];
  selectedTags: string[];
  setSelectedTags: (tags: string[]) => void;
}

export default function ProductBasicInfo({
  languages,
  names,
  setNames,
  slug,
  setSlug,
  slugReadOnly = false,
  sortOrder,
  setSortOrder,
  isPublished,
  setIsPublished,
  fulfillmentType,
  setFulfillmentType,
  saleStartAt,
  setSaleStartAt,
  descriptions,
  setDescriptions,
  categorySlug,
  setCategorySlug,
  brandSlug,
  setBrandSlug,
  categories,
  brands,
  tags,
  selectedTags,
  setSelectedTags,
}: ProductBasicInfoProps) {
  const t = useTranslations("admin");
  const [contentLang, setContentLang] = useSectionLocale(languages);
  const validCategorySlug = categories.some((c) => c.slug === categorySlug)
    ? categorySlug
    : "";
  const validBrandSlug = brands.some((b) => b.slug === brandSlug)
    ? brandSlug
    : "";

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <LocalizedTextField
        languages={languages}
        label={t("products.productName")}
        values={names}
        onChange={setNames}
        requiredLang={getPrimaryContentLanguage()}
      />

      <Box sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
        <TextField
          label={t("products.slugLabel")}
          value={slug}
          onChange={(e) => setSlug(e.target.value)}
          required
          disabled={slugReadOnly}
          sx={{ flex: 1 }}
          helperText={
            slugReadOnly
              ? t("products.slugImmutable")
              : t("products.slugHelper")
          }
        />
        <TextField
          label={t("products.sortOrder")}
          type="number"
          value={sortOrder}
          onChange={(e) => setSortOrder(Number(e.target.value))}
          helperText={t("products.sortOrderHelper")}
          sx={{ width: 160 }}
        />
        <FormControlLabel
          control={
            <Switch
              checked={isPublished}
              onChange={(e) => setIsPublished(e.target.checked)}
            />
          }
          label={t("products.publish")}
          sx={{ mt: 1 }}
        />
      </Box>

      <TextField
        select
        label={t("products.fulfillmentType")}
        value={
          fulfillmentType === "DIGITAL" || fulfillmentType === "EXTERNAL"
            ? fulfillmentType
            : "PHYSICAL"
        }
        onChange={(e) => setFulfillmentType(e.target.value)}
        helperText={t("products.fulfillmentTypeHelper")}
        sx={{ maxWidth: 420 }}
      >
        <MenuItem value="PHYSICAL">
          {t("products.fulfillmentPhysical")}
        </MenuItem>
        <MenuItem value="DIGITAL">{t("products.fulfillmentDigital")}</MenuItem>
        <MenuItem value="EXTERNAL">
          {t("products.fulfillmentExternal")}
        </MenuItem>
      </TextField>

      <TextField
        label={t("products.saleStartAt")}
        type="datetime-local"
        value={saleStartAt}
        onChange={(e) => setSaleStartAt(e.target.value)}
        fullWidth
        slotProps={{ inputLabel: { shrink: true } }}
        helperText={t("products.saleStartAtHelper")}
      />

      <LocalizedTextField
        languages={languages}
        label={t("products.productDescription")}
        values={descriptions}
        onChange={setDescriptions}
        lang={contentLang}
        onLangChange={setContentLang}
        multiline
        rows={3}
      />

      <Box sx={{ display: "flex", gap: 2 }}>
        <TextField
          select
          label={t("products.category")}
          value={validCategorySlug}
          onChange={(e) => setCategorySlug(e.target.value)}
          fullWidth
        >
          <MenuItem value="">{t("common.none")}</MenuItem>
          {(() => {
            type Category = (typeof categories)[0];
            const renderCategory = (
              cat: Category,
              level = 0,
            ): JSX.Element[] => {
              const indent = "  ".repeat(level);
              const prefix = level > 0 ? "└─ " : "";

              const children = categories.filter(
                (c) => c.parentSlug === cat.slug,
              );

              return [
                <MenuItem
                  key={cat.slug}
                  value={cat.slug}
                  sx={{ pl: 2 + level * 2 }}
                >
                  {indent}
                  {prefix}
                  {catalogLabel(cat.name, contentLang, cat.slug)}
                </MenuItem>,
                ...children.flatMap((child) =>
                  renderCategory(child, level + 1),
                ),
              ];
            };

            return categories
              .filter((cat) => !cat.parentSlug)
              .flatMap((cat) => renderCategory(cat));
          })()}
        </TextField>
        <TextField
          select
          label={t("products.brand")}
          value={validBrandSlug}
          onChange={(e) => setBrandSlug(e.target.value)}
          fullWidth
        >
          <MenuItem value="">{t("common.none")}</MenuItem>
          {brands.map((brand) => (
            <MenuItem key={brand.slug} value={brand.slug}>
              {catalogLabel(brand.name, contentLang, brand.slug)}
            </MenuItem>
          ))}
        </TextField>
      </Box>

      <Box>
        <Typography variant="subtitle2" color="text.secondary" gutterBottom>
          {t("products.productTags")}
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          {tags.map((tag) => {
            const isSelected = selectedTags.includes(tag.slug);
            return (
              <Button
                key={tag.slug}
                variant={isSelected ? "contained" : "outlined"}
                size="small"
                onClick={() => {
                  setSelectedTags(
                    isSelected
                      ? selectedTags.filter((s) => s !== tag.slug)
                      : [...selectedTags, tag.slug],
                  );
                }}
              >
                {catalogLabel(tag.name, contentLang, tag.slug)}
              </Button>
            );
          })}
        </Box>
      </Box>
    </Box>
  );
}
