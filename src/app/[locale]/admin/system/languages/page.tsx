"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  Checkbox,
  FormControlLabel,
  FormGroup,
  Typography,
} from "@mui/material";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminFormActions from "@/components/admin/AdminFormActions";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import AdminLanguageSwitcher from "@/components/admin/AdminLanguageSwitcher";
import {
  getGen3StorefrontConfig,
  saveGen3StorefrontConfig,
} from "@/lib/admin/gen3StorefrontConfig";
import {
  STOREFRONT_LOCALES_CONFIG_KEYS,
  getDefaultEnabledLocales,
  serializeEnabledLocales,
  parseEnabledLocalesValue,
} from "@/config/storefrontLocales";
import { siteConfig } from "@/config/site.config";
import { LANGUAGES } from "@/i18n/locales";
import {
  adminUiLangToBcp47,
  parseAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import { useSetEnabledLocales } from "@/components/EnabledLocalesProvider";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

async function saveEnabledLocales(locales: string[]) {
  await saveGen3StorefrontConfig({
    key: STOREFRONT_LOCALES_CONFIG_KEYS.enabled,
    value: serializeEnabledLocales(locales),
    description:
      "Enabled storefront URL locales (subset of site.config installed locales)",
    category: "site",
  });
}

export default function LanguageSettingsPage() {
  const t = useTranslations("admin");
  const locale = useLocale();
  const router = useRouter();
  const setEnabledLocales = useSetEnabledLocales();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(getDefaultEnabledLocales()),
  );
  const [persisted, setPersisted] = useState<Set<string>>(
    () => new Set(getDefaultEnabledLocales()),
  );
  const [hasCustomConfig, setHasCustomConfig] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const cfg = await getGen3StorefrontConfig({
        key: STOREFRONT_LOCALES_CONFIG_KEYS.enabled,
      });
      const parsed = parseEnabledLocalesValue(cfg.data?.value);
      const enabled = new Set(parsed ?? getDefaultEnabledLocales());
      setSelected(enabled);
      setPersisted(new Set(enabled));
      setHasCustomConfig(Boolean(cfg.data?.value));
    } catch (err) {
      console.error(err);
      setError(t("system.storefrontLocales.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggle = (urlLocale: string) => {
    if (urlLocale === siteConfig.defaultLocale) return;
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(urlLocale)) next.delete(urlLocale);
      else next.add(urlLocale);
      next.add(siteConfig.defaultLocale);
      return next;
    });
  };

  const newlyEnabledNames = LANGUAGES.filter(
    (lang) => selected.has(lang.locale) && !persisted.has(lang.locale),
  ).map((lang) => lang.name);
  const newlyEnabledLabel =
    newlyEnabledNames.length === 0
      ? ""
      : new Intl.ListFormat(adminUiLangToBcp47(parseAdminUiLang(locale)), {
          style: "long",
          type: "conjunction",
        }).format(newlyEnabledNames);

  const handleSave = async () => {
    setSaving(true);
    startNavigationProgress({ hold: true });
    setMessage("");
    setError("");
    try {
      const locales = serializeEnabledLocales([...selected]);
      const parsed =
        parseEnabledLocalesValue(locales) ?? getDefaultEnabledLocales();
      await saveEnabledLocales(parsed);
      // Update Admin language tabs immediately (provider is client-cached from layout).
      setEnabledLocales(parsed);
      await revalidateStorefront("site");
      router.refresh();
      const enabled = new Set(parsed);
      setSelected(enabled);
      setPersisted(new Set(enabled));
      setHasCustomConfig(true);
      setMessage(t("system.storefrontLocales.saveSuccess"));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("system.storefrontLocales.saveFailed"),
      );
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader
        title={t("system.storefrontLocales.title")}
        subtitle={t("system.storefrontLocales.intro")}
      />

      <AdminSuccessDialog
        open={Boolean(message)}
        message={message}
        onConfirm={() => setMessage("")}
      />
      {error ? (
        <AdminErrorDialog message={error} onClose={() => setError("")} />
      ) : null}

      <div className="admin-form">
        <AdminFormSection title={t("language.panelTitle")}>
          <Typography variant="body2" color="text.secondary">
            {t("language.panelHint")}
          </Typography>
          <AdminLanguageSwitcher variant="panel" />
        </AdminFormSection>

        <AdminFormSection title={t("system.storefrontLocales.storefrontTitle")}>
          {loading ? (
            <AdminLoading variant="section" />
          ) : (
            <>
              <Typography variant="body2" color="text.secondary">
                {t("system.storefrontLocales.storefrontIntro")}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {t("system.storefrontLocales.defaultNote")}{" "}
                {t("system.storefrontLocales.installedNote", {
                  locales: siteConfig.locales.join(", "),
                })}
              </Typography>
              {newlyEnabledLabel ? (
                <Alert severity="warning">
                  {t("system.storefrontLocales.newLocaleHint", {
                    locales: newlyEnabledLabel,
                  })}
                </Alert>
              ) : null}

              <FormGroup>
                {LANGUAGES.map((lang) => {
                  const isDefault = lang.locale === siteConfig.defaultLocale;
                  return (
                    <FormControlLabel
                      key={lang.locale}
                      control={
                        <Checkbox
                          checked={selected.has(lang.locale)}
                          disabled={isDefault}
                          onChange={() => toggle(lang.locale)}
                        />
                      }
                      label={`${lang.name}${
                        isDefault
                          ? ` — ${t("system.storefrontLocales.defaultLocale")}`
                          : ""
                      }`}
                    />
                  );
                })}
              </FormGroup>
            </>
          )}
        </AdminFormSection>
        {!loading ? (
          <AdminFormActions>
            <Button
              variant="contained"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving
                ? t("common.saving")
                : t("system.storefrontLocales.saveSettings")}
            </Button>
            <Typography variant="caption" color="text.secondary">
              {hasCustomConfig
                ? t("system.storefrontLocales.usingCustomConfig")
                : t("system.storefrontLocales.usingDefaults")}
            </Typography>
          </AdminFormActions>
        ) : null}
      </div>
    </AdminPage>
  );
}
