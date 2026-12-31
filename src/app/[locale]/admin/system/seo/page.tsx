"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  MenuItem,
  TextField,
  Typography,
} from "@mui/material";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import {
  getGen3StorefrontConfig,
  saveGen3StorefrontConfig,
} from "@/lib/admin/gen3StorefrontConfig";
import {
  SEO_CONFIG_KEYS,
  SEO_LANGS,
  SEO_PAGE_KEYS,
  getBuiltinSeoEntry,
  isSeoLang,
  parseSeoPageOverrides,
  serializeSeoPageOverrides,
  type SeoLang,
  type SeoPageEntry,
  type SeoPageKey,
  type SeoPageOverrides,
} from "@/config/seoPages";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import type { LanguageOption } from "@/i18n/locales";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

type FormState = Record<SeoPageKey, Record<SeoLang, SeoPageEntry>>;

function emptyEntry(): SeoPageEntry {
  return { title: "", description: "" };
}

function createEmptyForm(): FormState {
  const form = {} as FormState;
  for (const pageKey of SEO_PAGE_KEYS) {
    const byLang = {} as Record<SeoLang, SeoPageEntry>;
    for (const lang of SEO_LANGS) {
      byLang[lang] = emptyEntry();
    }
    form[pageKey] = byLang;
  }
  return form;
}

function overridesToForm(overrides: SeoPageOverrides): FormState {
  const form = createEmptyForm();
  for (const pageKey of SEO_PAGE_KEYS) {
    for (const lang of SEO_LANGS) {
      const entry = overrides[pageKey]?.[lang];
      form[pageKey][lang] = {
        title: entry?.title?.trim() ?? "",
        description: entry?.description?.trim() ?? "",
      };
    }
  }
  return form;
}

function formToOverrides(form: FormState): SeoPageOverrides {
  const overrides: SeoPageOverrides = {};
  for (const pageKey of SEO_PAGE_KEYS) {
    const byLang: Partial<Record<SeoLang, Partial<SeoPageEntry>>> = {};
    for (const lang of SEO_LANGS) {
      const title = form[pageKey][lang].title.trim();
      const description = form[pageKey][lang].description.trim();
      if (!title && !description) continue;
      byLang[lang] = { title, description };
    }
    if (Object.keys(byLang).length > 0) {
      overrides[pageKey] = byLang;
    }
  }
  return overrides;
}

function enabledSeoLanguages(languages: LanguageOption[]) {
  return languages.filter((item): item is LanguageOption & { code: SeoLang } =>
    isSeoLang(item.code),
  );
}

export default function SeoSettingsPage() {
  const t = useTranslations("admin");
  const contentLanguages = useEnabledLanguages();
  const langOptions = useMemo(
    () => enabledSeoLanguages(contentLanguages),
    [contentLanguages],
  );
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<FormState>(() => createEmptyForm());
  const [hasCustomConfig, setHasCustomConfig] = useState(false);
  const [pageKey, setPageKey] = useState<SeoPageKey>("home");
  const [lang, setLang] = useState<SeoLang>(
    () => enabledSeoLanguages(contentLanguages)[0]?.code ?? "en",
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const builtin = useMemo(
    () => getBuiltinSeoEntry(pageKey, lang),
    [pageKey, lang],
  );
  const current = form[pageKey][lang];
  const usingOverride = Boolean(
    current.title.trim() || current.description.trim(),
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data, errors } = await getGen3StorefrontConfig({
        key: SEO_CONFIG_KEYS.pages,
      });
      if (errors?.length) {
        throw new Error(errors.map((item) => item.message).join("; "));
      }
      const overrides = parseSeoPageOverrides(data?.value);
      setForm(overridesToForm(overrides));
      setHasCustomConfig(Boolean(data?.value?.trim()));
    } catch (err) {
      console.error(err);
      setError(t("system.seo.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (langOptions.length === 0) return;
    if (!langOptions.some((item) => item.code === lang)) {
      setLang(langOptions[0].code);
    }
  }, [lang, langOptions]);

  const updateField = (field: keyof SeoPageEntry, value: string) => {
    setForm((prev) => ({
      ...prev,
      [pageKey]: {
        ...prev[pageKey],
        [lang]: {
          ...prev[pageKey][lang],
          [field]: value,
        },
      },
    }));
  };

  const fillDefaultsForCurrent = () => {
    const defaults = getBuiltinSeoEntry(pageKey, lang);
    setForm((prev) => ({
      ...prev,
      [pageKey]: {
        ...prev[pageKey],
        [lang]: {
          title: defaults.title,
          description: defaults.description,
        },
      },
    }));
  };

  const clearCurrent = () => {
    setForm((prev) => ({
      ...prev,
      [pageKey]: {
        ...prev[pageKey],
        [lang]: emptyEntry(),
      },
    }));
  };

  const handleSave = async () => {
    setMessage("");
    setError("");
    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
      const overrides = formToOverrides(form);
      const value = serializeSeoPageOverrides(overrides);
      await saveGen3StorefrontConfig({
        key: SEO_CONFIG_KEYS.pages,
        value,
        description:
          "Storefront page SEO title/description overrides by locale",
        category: "seo",
      });
      await revalidateStorefront("site");
      setHasCustomConfig(Boolean(value && value !== "{}"));
      setMessage(t("system.seo.saveSuccess"));
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : t("system.seo.saveFailed"));
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader
        title={t("system.seo.title")}
        subtitle={t("system.seo.intro")}
      />
      <Alert severity="info" sx={{ mb: 2 }}>
        {t("system.seo.placeholderNote")}
      </Alert>

      {message && (
        <AdminSuccessDialog
          open={Boolean(message)}
          message={message}
          onConfirm={() => setMessage("")}
        />
      )}
      {error && (
        <AdminErrorDialog message={error} onClose={() => setError("")} />
      )}

      <AdminFormSection title={t("system.seo.sectionCopy")}>
        {loading ? (
          <AdminLoading variant="section" />
        ) : (
          <>
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                gap: 1.5,
                alignItems: "flex-start",
              }}
            >
              <TextField
                select
                label={t("system.seo.page")}
                value={pageKey}
                onChange={(event) =>
                  setPageKey(event.target.value as SeoPageKey)
                }
                sx={{ flex: "1 1 220px", minWidth: 180 }}
              >
                {SEO_PAGE_KEYS.map((key) => (
                  <MenuItem key={key} value={key}>
                    {t(`system.seo.pages.${key}`)}
                  </MenuItem>
                ))}
              </TextField>
              {langOptions.length > 1 ? (
                <TextField
                  select
                  label={t("common.currentLanguage")}
                  value={
                    langOptions.some((item) => item.code === lang) ? lang : ""
                  }
                  onChange={(event) => {
                    const next = event.target.value;
                    if (isSeoLang(next)) setLang(next);
                  }}
                  sx={{ flex: "0 1 220px", minWidth: 160 }}
                >
                  {langOptions.map((item) => (
                    <MenuItem key={item.code} value={item.code}>
                      {item.flag ? `${item.flag} ` : ""}
                      {item.name} ({item.code})
                    </MenuItem>
                  ))}
                </TextField>
              ) : null}
            </Box>

            <Typography variant="caption" color="text.secondary">
              {usingOverride
                ? t("system.seo.usingOverride")
                : t("system.seo.usingDefault")}
            </Typography>

            <TextField
              label={t("system.seo.seoTitle")}
              fullWidth
              value={current.title}
              onChange={(event) => updateField("title", event.target.value)}
              placeholder={builtin.title}
            />
            <TextField
              label={t("system.seo.seoDescription")}
              fullWidth
              multiline
              minRows={3}
              value={current.description}
              onChange={(event) =>
                updateField("description", event.target.value)
              }
              placeholder={builtin.description}
            />

            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5 }}>
              <Button variant="outlined" onClick={fillDefaultsForCurrent}>
                {t("system.seo.fillDefault")}
              </Button>
              <Button
                variant="outlined"
                color="inherit"
                onClick={clearCurrent}
                disabled={!usingOverride}
              >
                {t("system.seo.clearOverride")}
              </Button>
            </Box>

            <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
              <Button
                variant="contained"
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? t("common.saving") : t("system.seo.saveSettings")}
              </Button>
              <Typography variant="caption" color="text.secondary">
                {hasCustomConfig
                  ? t("system.seo.usingCustomConfig")
                  : t("system.seo.notConfigured")}
              </Typography>
            </Box>
          </>
        )}
      </AdminFormSection>
    </AdminPage>
  );
}
