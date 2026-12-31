"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import {
  listAdminTaxonomy,
  type AdminBrandGroup,
  getAdminTaxonomy,
  saveAdminBrand,
} from "@/lib/admin/gen3Taxonomy";
import { uploadAdminImage } from "@/lib/media/adminImageClient";
import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter, useParams } from "next/navigation";

import { useState, useEffect } from "react";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import LocalizedTextField from "@/components/admin/LocalizedTextField";
import {
  Box,
  TextField,
  Button,
  Avatar,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Chip,
} from "@mui/material";
import { CloudUpload } from "@mui/icons-material";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import {
  resolveLocalizedFromLocale,
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
} from "@/i18n/locales";

import { useTranslations } from "next-intl";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

type BrandCategory = AdminBrandGroup;

export default function AddBrand() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const { locale } = useParams<{ locale: string }>();

  useEffect(() => {
    const loadBrandCategories = async () => {
      try {
        const data = await listAdminTaxonomy("brandGroups");
        setBrandCategories(data);
      } catch (error) {
        console.error("Failed to load brand categories:", error);
      }
    };
    loadBrandCategories();
  }, []);
  const [names, setNames] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState("");
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [logo, setLogo] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>("");
  const [website, setWebsite] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive] = useState(true);
  const [seoTitles, setSeoTitles] = useState<Record<string, string>>({});
  const [seoDescriptions, setSeoDescriptions] = useState<
    Record<string, string>
  >({});
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [brandCategories, setBrandCategories] = useState<BrandCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLogo(file);
      setLogoPreview(URL.createObjectURL(file));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messageSuccess) return;
    const missing: string[] = [];
    if (!names[getPrimaryContentLanguage()]?.trim()) {
      missing.push(
        t("common.primaryLanguageField", {
          field: t("brands.name"),
          language: getPrimaryLanguageName(),
        }),
      );
    }
    if (!slug.trim()) missing.push(t("brands.slugLabel"));
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }

    setLoading(true);
    startNavigationProgress({ hold: true });
    try {
      // Check whether slug already exists
      if (await getAdminTaxonomy("brands", slug)) {
        setMessage(t("brands.slugExists"));
        setMessageSuccess(false);
        setLoading(false);
        return;
      }

      const nameData = Object.fromEntries(
        Object.entries(names).filter(([, v]) => v),
      );
      const descData = Object.fromEntries(
        Object.entries(descriptions).filter(([, v]) => v),
      );
      const seoTitleData = Object.fromEntries(
        Object.entries(seoTitles).filter(([, v]) => v),
      );
      const seoDescData = Object.fromEntries(
        Object.entries(seoDescriptions).filter(([, v]) => v),
      );

      let logoUrl = undefined;
      if (logo) {
        logoUrl = await uploadAdminImage(logo, "zivo-gallery/makers");
      }

      await saveAdminBrand(
        {
          name: JSON.stringify(nameData),
          slug,
          logo: logoUrl,
          description:
            Object.keys(descData).length > 0
              ? JSON.stringify(descData)
              : undefined,
          website: website || undefined,
          sortOrder,
          isActive,
          seoTitle:
            Object.keys(seoTitleData).length > 0
              ? JSON.stringify(seoTitleData)
              : undefined,
          seoDescription:
            Object.keys(seoDescData).length > 0
              ? JSON.stringify(seoDescData)
              : undefined,
        },
        selectedCategories,
      );

      setMessage(t("brands.addSuccess"));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to add brand:", error);
      setMessage(t("brands.addFailed"));
      setMessageSuccess(false);
    } finally {
      setLoading(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("brands.add")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          router.push(adminHref(locale, "/admin/brands"));
        }}
      />

      {message && !messageSuccess && (
        <AdminErrorDialog message={message} onClose={() => setMessage("")} />
      )}

      <Box
        component="form"
        className="admin-form"
        noValidate
        onSubmit={handleSubmit}
      >
        <AdminFormSection title={t("products.basicInfoSection")}>
          <LocalizedTextField
            languages={contentLanguages}
            label={t("brands.name")}
            values={names}
            onChange={setNames}
            requiredLang={getPrimaryContentLanguage()}
          />

          <TextField
            label={t("brands.slugLabel")}
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            required
            fullWidth
            helperText={t("brands.slugHelper")}
          />

          <LocalizedTextField
            languages={contentLanguages}
            label={t("brands.description")}
            values={descriptions}
            onChange={setDescriptions}
            multiline
            rows={2}
          />

          <TextField
            label={t("brands.website")}
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            fullWidth
            helperText={t("brands.websiteHelper")}
          />

          <TextField
            label={t("brands.sortWeight")}
            type="number"
            value={sortOrder}
            onChange={(e) => setSortOrder(Number(e.target.value))}
            fullWidth
            helperText={t("brands.sortWeightHelper")}
          />

          <FormControl fullWidth>
            <InputLabel id="brand-categories-label">
              {t("brands.brandCategoriesLabel")}
            </InputLabel>
            <Select
              labelId="brand-categories-label"
              label={t("brands.brandCategoriesLabel")}
              multiple
              value={selectedCategories}
              onChange={(e) =>
                setSelectedCategories(e.target.value as string[])
              }
              renderValue={(selected) => (
                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                  {selected.map((value) => {
                    const category = brandCategories.find(
                      (c) => c.id === value,
                    );
                    const name = category
                      ? resolveLocalizedFromLocale(category.name, locale) ||
                        value
                      : value;
                    return <Chip key={value} label={name} size="small" />;
                  })}
                </Box>
              )}
            >
              {brandCategories.map((category) => {
                const name =
                  resolveLocalizedFromLocale(category.name, locale) ||
                  category.id;
                return (
                  <MenuItem key={category.id} value={category.id}>
                    {name}
                  </MenuItem>
                );
              })}
            </Select>
          </FormControl>
        </AdminFormSection>

        <AdminFormSection title={t("brands.logo")}>
          <Button
            component="label"
            variant="outlined"
            startIcon={<CloudUpload />}
          >
            {t("brands.uploadLogo")}
            <input
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleLogoChange}
            />
          </Button>
          {logoPreview ? (
            <Avatar
              src={logoPreview}
              sx={{ width: 80, height: 80 }}
              variant="rounded"
            />
          ) : null}
        </AdminFormSection>

        <AdminFormSection title={t("brands.seoSettings")}>
          <LocalizedTextField
            languages={contentLanguages}
            label={t("brands.seoTitle")}
            values={seoTitles}
            onChange={setSeoTitles}
          />
          <LocalizedTextField
            languages={contentLanguages}
            label={t("brands.seoDescription")}
            values={seoDescriptions}
            onChange={setSeoDescriptions}
            multiline
            rows={2}
          />
        </AdminFormSection>

        <Box className="admin-form-actions">
          <Button
            type="submit"
            variant="contained"
            disabled={loading || messageSuccess}
          >
            {loading ? t("brands.adding") : t("brands.add")}
          </Button>
          <Button
            variant="outlined"
            onClick={() => router.push(adminHref(locale, "/admin/brands"))}
          >
            {t("common.cancel")}
          </Button>
        </Box>
      </Box>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
