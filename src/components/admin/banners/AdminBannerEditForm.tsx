"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { storeInputDate, toDatetimeLocal } from "@/lib/admin/datetimeLocal";
import { getPrimaryContentLanguage } from "@/i18n/locales";

import { storefrontLocaleFromPathname } from "@/i18n/localizedPath";
import { adminHref } from "@/lib/admin/adminPaths";

import { useTranslations } from "next-intl";
import { useRouter, useParams } from "next/navigation";
import { useState, useEffect, useMemo } from "react";
import {
  Typography,
  Box,
  TextField,
  Button,
  Avatar,
  MenuItem,
  Switch,
  FormControlLabel,
} from "@mui/material";
import { CloudUpload } from "@mui/icons-material";
import { gen3StorefrontBanners } from "@/lib/admin/gen3StorefrontBanners";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import { uploadAdminImage } from "@/lib/media/adminImageClient";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { normalizeBannerLocale } from "@/lib/banners/bannerLocale";
import { isColorCapableBannerPosition } from "@/lib/banners/positions";
import {
  defaultBannerColor,
  normalizeBannerColor,
} from "@/lib/banners/bannerSurface";
import {
  bannerAdminEditPath,
  bannerAdminListPath,
  bannerScopeForPosition,
  defaultPositionForScope,
  isPositionInScope,
  positionsForScope,
  type BannerAdminScope,
} from "@/lib/banners/bannerAdminScope";
import { deleteBannerImageIfOrphan } from "@/lib/banners/bannerStorageCleanup";
import { normalizeBannerUrl } from "@/utils/bannerLink";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

function parseJsonField(value: unknown): Record<string, string> {
  if (!value) return {};
  if (typeof value === "object") return value as Record<string, string>;
  try {
    return JSON.parse(value as string);
  } catch {
    return {};
  }
}

function pickOverlayText(map: Record<string, string>, locale: string): string {
  if (map[locale]?.trim()) return map[locale];
  return Object.values(map).find((v) => v?.trim()) ?? "";
}

function overlayJson(lang: string, value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return JSON.stringify({ [lang]: trimmed });
}

export default function AdminBannerEditForm({
  scope,
}: {
  scope: BannerAdminScope;
}) {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const bannerId = params?.id as string;
  const copyPrefix = scope === "layout" ? "layoutBanners" : "banners";
  const listPath = bannerAdminListPath(scope);
  const scopePositions = positionsForScope(scope);

  const [bannerLocale, setBannerLocale] = useState(
    contentLanguages[0]?.code ?? getPrimaryContentLanguage(),
  );
  const [eyebrow, setEyebrow] = useState("");
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [buttonText, setButtonText] = useState("");
  const [eyebrowMap, setEyebrowMap] = useState<Record<string, string>>({});
  const [titleMap, setTitleMap] = useState<Record<string, string>>({});
  const [subtitleMap, setSubtitleMap] = useState<Record<string, string>>({});
  const [buttonTextMap, setButtonTextMap] = useState<Record<string, string>>(
    {},
  );
  const [url, setUrl] = useState("");
  const [position, setPosition] = useState(defaultPositionForScope(scope));
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [existingImageKey, setExistingImageKey] = useState("");
  const [backgroundColor, setBackgroundColor] = useState("");
  const [removeImage, setRemoveImage] = useState(false);
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const localeOptions = useMemo(() => {
    const codes = new Set(contentLanguages.map((lang) => lang.code));
    if (bannerLocale && !codes.has(bannerLocale)) {
      return [
        {
          code: bannerLocale,
          name: bannerLocale,
          flag: "",
          locale: bannerLocale,
        },
        ...contentLanguages,
      ];
    }
    return contentLanguages;
  }, [bannerLocale, contentLanguages]);

  const goToList = () => {
    const locale = storefrontLocaleFromPathname(window.location.pathname);
    router.push(adminHref(locale, `/admin${listPath}`));
  };

  useEffect(() => {
    let cancelled = false;
    const loadBanner = async () => {
      try {
        const { data } = await gen3StorefrontBanners.get({ id: bannerId });
        if (cancelled) return;
        const actualScope = bannerScopeForPosition(data?.position);
        if (!data || !actualScope) {
          setMessage(t(`${copyPrefix}.notFound`));
          return;
        }
        if (actualScope !== scope) {
          const locale = storefrontLocaleFromPathname(window.location.pathname);
          router.replace(
            adminHref(
              locale,
              `/admin${bannerAdminEditPath(actualScope, bannerId)}`,
            ),
          );
          return;
        }

        const resolvedLocale =
          normalizeBannerLocale(data.locale) ||
          contentLanguages[0]?.code ||
          getPrimaryContentLanguage();
        const eyebrows = parseJsonField(data.eyebrow);
        const titles = parseJsonField(data.title);
        const subtitles = parseJsonField(data.subtitle);
        const buttonTexts = parseJsonField(data.buttonText);

        setBannerLocale(resolvedLocale);
        setEyebrowMap(eyebrows);
        setTitleMap(titles);
        setSubtitleMap(subtitles);
        setButtonTextMap(buttonTexts);
        setEyebrow(pickOverlayText(eyebrows, resolvedLocale));
        setTitle(pickOverlayText(titles, resolvedLocale));
        setSubtitle(pickOverlayText(subtitles, resolvedLocale));
        setButtonText(pickOverlayText(buttonTexts, resolvedLocale));
        setUrl(data.url || "");
        setPosition(
          isPositionInScope(scope, data.position)
            ? data.position
            : defaultPositionForScope(scope),
        );
        setStartDate(toDatetimeLocal(data.startDate));
        setEndDate(toDatetimeLocal(data.endDate));
        setSortOrder(data.sortOrder ?? 0);
        setIsActive(data.isActive ?? true);
        setBackgroundColor(
          data.backgroundColor || defaultBannerColor(data.position),
        );
        setRemoveImage(false);

        if (data.imageKey) {
          setExistingImageKey(data.imageKey);
          setImagePreview(
            getCachedCdnImageUrl(data.imageKey, "Banner", {
              updatedAt: data.updatedAt,
              size: { width: 320, height: 180 },
            }),
          );
        }
      } catch (error) {
        if (cancelled) return;
        console.error("Failed to load banner:", error);
        setMessage(t(`${copyPrefix}.loadFailed`));
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    void loadBanner();
    return () => {
      cancelled = true;
    };
  }, [bannerId, contentLanguages, copyPrefix, router, scope, t]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImage(file);
      setImagePreview(URL.createObjectURL(file));
      setRemoveImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messageSuccess) return;
    const colorCapable = isColorCapableBannerPosition(position);
    const normalizedColor = colorCapable
      ? normalizeBannerColor(backgroundColor)
      : null;
    const keepingImage = Boolean(image || (existingImageKey && !removeImage));
    const missing: string[] = [];
    if (!bannerLocale.trim()) missing.push(t("banners.form.locale"));
    if (!keepingImage && !normalizedColor)
      missing.push(t("banners.form.image"));
    if (colorCapable && backgroundColor.trim() && !normalizedColor) {
      missing.push(t("banners.form.backgroundColor"));
    }
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }

    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
      let imageKey = removeImage ? null : existingImageKey || null;
      const previousImageKey = existingImageKey;
      if (image) {
        imageKey = await uploadAdminImage(image, "zivo-gallery/pennants");
      }

      if (!imageKey && !normalizedColor) {
        setMissingFields([t("banners.form.image")]);
        setSaving(false);
        return;
      }

      await gen3StorefrontBanners.update({
        id: bannerId,
        eyebrow:
          scope !== "carousel" ? null : overlayJson(bannerLocale, eyebrow),
        title: overlayJson(bannerLocale, title),
        subtitle: overlayJson(bannerLocale, subtitle),
        buttonText: overlayJson(bannerLocale, buttonText),
        imageKey,
        backgroundColor: normalizedColor,
        url: normalizeBannerUrl(url),
        position,
        locale: bannerLocale,
        startDate: startDate ? storeInputDate(startDate).toISOString() : null,
        endDate: endDate ? storeInputDate(endDate).toISOString() : null,
        sortOrder,
        isActive,
      });

      if (previousImageKey && previousImageKey !== imageKey) {
        await deleteBannerImageIfOrphan(previousImageKey, {
          excludeBannerId: bannerId,
        });
      }

      await revalidateStorefront("banners");
      setMessage(t(`${copyPrefix}.updateSuccess`));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to update banner:", error);
      setMessage(t(`${copyPrefix}.updateFailed`));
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
      <AdminPageHeader title={t(`${copyPrefix}.edit`)} />
      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          setMessage("");
          setMessageSuccess(false);
          startNavigationProgress();
          goToList();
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
            {localeOptions.length > 1 ? (
              <TextField
                select
                required
                label={t("banners.form.locale")}
                value={bannerLocale}
                onChange={(e) => {
                  const nextLocale = e.target.value;
                  const nextEyebrows = {
                    ...eyebrowMap,
                    [bannerLocale]: eyebrow,
                  };
                  const nextTitles = { ...titleMap, [bannerLocale]: title };
                  const nextSubtitles = {
                    ...subtitleMap,
                    [bannerLocale]: subtitle,
                  };
                  const nextButtons = {
                    ...buttonTextMap,
                    [bannerLocale]: buttonText,
                  };
                  setEyebrowMap(nextEyebrows);
                  setTitleMap(nextTitles);
                  setSubtitleMap(nextSubtitles);
                  setButtonTextMap(nextButtons);
                  setBannerLocale(nextLocale);
                  setEyebrow(pickOverlayText(nextEyebrows, nextLocale));
                  setTitle(pickOverlayText(nextTitles, nextLocale));
                  setSubtitle(pickOverlayText(nextSubtitles, nextLocale));
                  setButtonText(pickOverlayText(nextButtons, nextLocale));
                }}
                fullWidth
                helperText={t(`${copyPrefix}.form.localeHelper`)}
              >
                {localeOptions.map((lang) => (
                  <MenuItem key={lang.code} value={lang.code}>
                    {lang.flag ? `${lang.flag} ` : ""}
                    {lang.name} ({lang.code})
                  </MenuItem>
                ))}
              </TextField>
            ) : null}

            {scope === "carousel" ? (
              <TextField
                label={t("banners.form.eyebrow")}
                value={eyebrow}
                onChange={(e) => setEyebrow(e.target.value)}
                fullWidth
              />
            ) : null}

            <TextField
              label={t("banners.form.title")}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              fullWidth
              helperText={t(`${copyPrefix}.form.overlayTextScopedHelper`, {
                locale: bannerLocale,
              })}
            />

            <TextField
              label={t("banners.form.subtitle")}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              multiline
              rows={2}
              fullWidth
            />

            <TextField
              label={t("banners.form.buttonText")}
              value={buttonText}
              onChange={(e) => setButtonText(e.target.value)}
              fullWidth
            />

            {isColorCapableBannerPosition(position) ? (
              <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
                <TextField
                  label={t("banners.form.backgroundColor")}
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                  fullWidth
                  placeholder="#e4dcd0"
                  helperText={t("banners.form.backgroundColorHelper")}
                />
                <Box
                  component="input"
                  type="color"
                  value={
                    normalizeBannerColor(backgroundColor) ??
                    defaultBannerColor(position) ??
                    "#e4dcd0"
                  }
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setBackgroundColor(e.target.value)
                  }
                  aria-label={t("banners.form.backgroundColor")}
                  sx={{
                    width: 48,
                    height: 48,
                    p: 0,
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 1,
                    background: "none",
                    cursor: "pointer",
                  }}
                />
              </Box>
            ) : null}

            <Box>
              <Typography
                variant="subtitle2"
                color="text.secondary"
                gutterBottom
              >
                {isColorCapableBannerPosition(position)
                  ? t("banners.form.imageOptional")
                  : t(`${copyPrefix}.form.image`)}
              </Typography>
              <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
                <Button
                  component="label"
                  variant="outlined"
                  startIcon={<CloudUpload />}
                >
                  {t("banners.form.changeImage")}
                  <input
                    type="file"
                    hidden
                    accept="image/*"
                    onChange={handleImageChange}
                  />
                </Button>
                {isColorCapableBannerPosition(position) &&
                (imagePreview || existingImageKey) &&
                !removeImage ? (
                  <Button
                    variant="outlined"
                    onClick={() => {
                      setRemoveImage(true);
                      setImage(null);
                      setImagePreview("");
                    }}
                  >
                    {t("banners.form.removeImage")}
                  </Button>
                ) : null}
              </Box>
              {imagePreview && !removeImage && (
                <Box sx={{ mt: 2 }}>
                  <Avatar
                    src={imagePreview}
                    sx={{ width: 160, height: 90 }}
                    variant="rounded"
                  />
                </Box>
              )}
            </Box>

            {scope === "layout" ? (
              <TextField
                select
                label={t("banners.form.displayPosition")}
                value={position}
                onChange={(e) => {
                  if (isPositionInScope(scope, e.target.value)) {
                    setPosition(e.target.value);
                    if (!backgroundColor.trim()) {
                      setBackgroundColor(defaultBannerColor(e.target.value));
                    }
                  }
                }}
                fullWidth
              >
                {scopePositions.map((value) => (
                  <MenuItem key={value} value={value}>
                    {t(
                      `banners.positions.${value}` as "banners.positions.HOME",
                    )}
                  </MenuItem>
                ))}
              </TextField>
            ) : null}

            <TextField
              label={t("banners.form.linkPath")}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              fullWidth
              placeholder="/products"
              helperText={t("banners.form.linkPathHelper")}
            />

            <Box sx={{ display: "flex", gap: 2 }}>
              <TextField
                label={t("banners.form.startTime")}
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                fullWidth
                slotProps={{ inputLabel: { shrink: true } }}
              />
              <TextField
                label={t("banners.form.endTime")}
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                fullWidth
                slotProps={{ inputLabel: { shrink: true } }}
              />
            </Box>

            <TextField
              label={t("banners.form.sortOrder")}
              type="number"
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              fullWidth
              helperText={t("banners.form.sortOrderHelper")}
            />

            <FormControlLabel
              control={
                <Switch
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
              }
              label={t("banners.form.enable")}
            />

            <Box sx={{ display: "flex", gap: 2 }}>
              <Button
                type="submit"
                variant="contained"
                disabled={saving || messageSuccess}
              >
                {saving ? t("common.saving") : t("banners.form.saveChanges")}
              </Button>
              <Button variant="outlined" onClick={goToList}>
                {t("common.cancel")}
              </Button>
            </Box>
          </AdminFormSection>
        </Box>
      </>
    </AdminPage>
  );
}
