"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import {
  Box,
  Button,
  FormControlLabel,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminFormActions from "@/components/admin/AdminFormActions";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import LocaleFieldTabs from "@/components/admin/LocaleFieldTabs";
import CookieConsentDialog from "@/components/common/CookieConsentDialog";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import { getSiteDisplayName } from "@/config/siteSettings";
import {
  getGen3AdminConfig,
  saveGen3ConfigEntries,
} from "@/lib/admin/gen3AdminConfig";
import {
  COOKIE_CONSENT_CONFIG_KEYS as keys,
  COOKIE_FIELDS,
  cleanCookieTranslations,
  mergeCookieConsentConfig,
  resolveCookieCopy,
  type CookieCopy,
  type CookieTranslations,
} from "@/config/cookieConsent";
import { invalidateCookieConsentConfigCache } from "@/lib/privacy/fetchCookieConsentConfig";

export default function CookieConsentSettings({
  defaults,
}: {
  defaults: Record<string, CookieCopy>;
}) {
  const t = useTranslations("admin.system.cookieConsent");
  const common = useTranslations("admin.common");
  const languages = useEnabledLanguages();
  const site = useSiteSettings();
  const [selected, setSelected] = useState("");
  const language =
    languages.find((item) => item.code === selected) ?? languages[0];
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [draft, setDraft] = useState<CookieTranslations>({});
  const [preview, setPreview] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getGen3AdminConfig(Object.values(keys))
      .then(({ values }) => {
        if (!active) return;
        const config = mergeCookieConsentConfig(values);
        setEnabled(config.enabled);
        setDraft(config.copy);
        setLoaded(true);
      })
      .catch(() => {
        if (active) setError(t("loadFailed"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t]);

  async function save() {
    setSaving(true);
    setError("");
    const copy = cleanCookieTranslations(draft, defaults);
    try {
      await saveGen3ConfigEntries([
        { key: keys.enabled, value: String(enabled) },
        { key: keys.copy, value: JSON.stringify(copy) },
      ]);
      invalidateCookieConsentConfigCache();
      setDraft(copy);
      setSaved(true);
    } catch {
      setError(t("saveFailed"));
    } finally {
      setSaving(false);
    }
  }

  const lang = language?.code;
  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader title={t("title")} subtitle={t("intro")} />
      {error && (
        <AdminErrorDialog message={error} onClose={() => setError("")} />
      )}
      <AdminSuccessDialog
        open={saved}
        message={t("saveSuccess")}
        onConfirm={() => setSaved(false)}
      />
      {loading ? (
        <AdminLoading variant="section" />
      ) : (
        loaded && (
          <div className="admin-form">
            <AdminFormSection
              title={t("behavior")}
              titleHint={t("behaviorNote")}
            >
              <FormControlLabel
                control={
                  <Switch
                    checked={enabled}
                    disabled={saving}
                    onChange={(event) => setEnabled(event.target.checked)}
                  />
                }
                label={t("enable")}
              />
              <Typography variant="body2" color="text.secondary">
                {t(enabled ? "enabledHint" : "disabledHint")}
              </Typography>
            </AdminFormSection>
            {language && (
              <AdminFormSection title={t("copy")} titleHint={t("copyHint")}>
                <Box sx={{ display: "grid", gap: 2 }}>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 1,
                    }}
                  >
                    <LocaleFieldTabs
                      languages={languages}
                      value={lang}
                      onChange={setSelected}
                    />
                    <Button
                      size="small"
                      disabled={saving}
                      onClick={() => setDraft({ ...draft, [lang]: {} })}
                    >
                      {t("resetLanguage")}
                    </Button>
                  </Box>
                  {COOKIE_FIELDS.map((field) => (
                    <TextField
                      key={field}
                      fullWidth
                      label={t("fields." + field)}
                      disabled={saving}
                      multiline={field === "message"}
                      minRows={field === "message" ? 5 : undefined}
                      value={draft[lang]?.[field] ?? defaults[lang][field]}
                      placeholder={defaults[lang][field]}
                      onChange={(event) =>
                        setDraft({
                          ...draft,
                          [lang]: {
                            ...draft[lang],
                            [field]: event.target.value,
                          },
                        })
                      }
                    />
                  ))}
                  <Typography variant="caption" color="text.secondary">
                    {t("tokens", { site: "{siteName}", button: "{accept}" })}
                  </Typography>
                </Box>
                <CookieConsentDialog
                  open={preview}
                  copy={resolveCookieCopy(
                    defaults[lang],
                    draft[lang],
                    getSiteDisplayName(site, language.locale),
                  )}
                  onAccept={() => setPreview(false)}
                  onClose={() => setPreview(false)}
                />
              </AdminFormSection>
            )}
            <AdminFormActions>
              <Button variant="contained" onClick={save} disabled={saving}>
                {saving ? common("saving") : t("saveSettings")}
              </Button>
              <Button
                variant="outlined"
                onClick={() => setPreview(true)}
                disabled={!language || saving}
              >
                {t("preview")}
              </Button>
            </AdminFormActions>
          </div>
        )
      )}
    </AdminPage>
  );
}
