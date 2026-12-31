"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import {
  getAdminTaxonomy,
  type AdminBrandGroup,
  listAdminTaxonomy,
  saveAdminBrand,
  getAdminBrandGroupIds,
} from "@/lib/admin/gen3Taxonomy";
import { getCdnImageUrl } from "@/utils/cdn";
import { uploadAdminImage } from "@/lib/media/adminImageClient";
import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter, useParams } from "next/navigation";

import { useState, useEffect } from "react";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import LocalizedTextField from "@/components/admin/LocalizedTextField";
import {
  Typography,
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

export default function EditBrand() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const { locale, slug: brandSlug } = useParams<{
    locale: string;
    slug: string;
  }>();
  const router = useRouter();
  const [names, setNames] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState("");
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const [logo, setLogo] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>("");
  const [existingLogo, setExistingLogo] = useState<string>("");
  const [existingLogoKey, setExistingLogoKey] = useState<string>("");
  const [website, setWebsite] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [seoTitles, setSeoTitles] = useState<Record<string, string>>({});
  const [seoDescriptions, setSeoDescriptions] = useState<
    Record<string, string>
  >({});
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [brandCategories, setBrandCategories] = useState<BrandCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  useEffect(() => {
    const loadBrandCategories = async () => {
      try {
        const data = await listAdminTaxonomy("brandGroups");
        setBrandCategories(data);
      } catch (error) {
        console.error("Failed to load brand categories:", error);
      }
    };

    const loadBrand = async () => {
      if (!brandSlug) {
        setMessage(t("brands.invalidSlug"));
        setMessageSuccess(false);
        setLoading(false);
        return;
      }
      try {
        const [data, groupIds] = await Promise.all([
          getAdminTaxonomy("brands", brandSlug),
          getAdminBrandGroupIds(brandSlug),
        ]);
        if (data) {
          const nameObj =
            typeof data.name === "string" ? JSON.parse(data.name) : data.name;
          const descObj = data.description
            ? typeof data.description === "string"
              ? JSON.parse(data.description)
              : data.description
            : {};
          const seoTitleObj = data.seoTitle
            ? typeof data.seoTitle === "string"
              ? JSON.parse(data.seoTitle)
              : data.seoTitle
            : {};
          const seoDescObj = data.seoDescription
            ? typeof data.seoDescription === "string"
              ? JSON.parse(data.seoDescription)
              : data.seoDescription
            : {};
          setNames(nameObj || {});
          setSlug(data.slug || "");
          setDescriptions(descObj || {});
          setWebsite(data.website || "");
          setSortOrder(data.sortOrder || 0);
          setIsActive(data.isActive ?? true);
          setSeoTitles(seoTitleObj || {});
          setSeoDescriptions(seoDescObj || {});

          setSelectedCategories(groupIds);

          if (data.logo) {
            setExistingLogoKey(data.logo);
            setExistingLogo(getCdnImageUrl(data.logo, data.slug));
          }
        }
      } catch (error) {
        console.error("Failed to load brand:", error);
        setMessage(t("brands.loadFailed"));
        setMessageSuccess(false);
      } finally {
        setLoading(false);
      }
    };
    loadBrandCategories();
    loadBrand();
  }, [brandSlug, t]);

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

    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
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

      let logoKey = existingLogoKey;
      if (logo) {
        logoKey = await uploadAdminImage(logo, "zivo-gallery/makers");
      }

      await saveAdminBrand(
        {
          slug: brandSlug,
          name: JSON.stringify(nameData),
          logo: logoKey || null,
          description:
            Object.keys(descData).length > 0 ? JSON.stringify(descData) : null,
          website: website || null,
          sortOrder,
          isActive,
          seoTitle:
            Object.keys(seoTitleData).length > 0
              ? JSON.stringify(seoTitleData)
              : null,
          seoDescription:
            Object.keys(seoDescData).length > 0
              ? JSON.stringify(seoDescData)
              : null,
        },
        selectedCategories,
        true,
      );

      setMessage(t("brands.updateSuccess"));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to update brand:", error);
      setMessage(t("brands.updateFailed"));
      setMessageSuccess(false);
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  if (loading) {
    return (
      <AdminPage maxWidth="lg">
        <AdminLoading />
      </AdminPage>
    );
  }

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("brands.edit")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          router.push(adminHref(locale, "/admin/brands"));
        }}
      />

      <>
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
              required
              fullWidth
              disabled
              helperText={t("brands.slugLockedHelper")}
            />

            <Box>
              <Typography
                variant="subtitle2"
                color="text.secondary"
                gutterBottom
              >
                {t("brands.logo")}
              </Typography>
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
              {(logoPreview || existingLogo) && (
                <Box sx={{ mt: 2 }}>
                  <Avatar
                    src={logoPreview || existingLogo}
                    sx={{ width: 80, height: 80 }}
                    variant="rounded"
                  />
                </Box>
              )}
            </Box>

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

            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <Typography variant="subtitle2">
                {t("brands.seoSettings")}
              </Typography>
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
            </Box>

            <Box sx={{ display: "flex", gap: 2 }}>
              <Button
                type="submit"
                variant="contained"
                disabled={saving || messageSuccess}
              >
                {saving ? t("common.saving") : t("common.save")}
              </Button>
              <Button
                variant="outlined"
                onClick={() => router.push(adminHref(locale, "/admin/brands"))}
              >
                {t("common.cancel")}
              </Button>
            </Box>
          </AdminFormSection>
        </Box>
      </>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
