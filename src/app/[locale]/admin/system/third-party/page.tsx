"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useLocale, useTranslations } from "next-intl";
import { SecretHelp, SecretStatus } from "@/components/admin/SecretStatus";
import { useCallback, useEffect, useState } from "react";
import {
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
import {
  getGen3AdminConfig,
  saveGen3ConfigEntries,
} from "@/lib/admin/gen3AdminConfig";
import {
  GOOGLE_ANALYTICS_CONFIG_KEYS,
  normalizeGaMeasurementId,
  validateGaMeasurementId,
} from "@/config/googleAnalytics";
import {
  LIVE_CHAT_CONFIG_KEYS,
  LIVE_CHAT_EXCLUDED_PATH_SEGMENTS,
  parseLiveChatEnabledValue,
} from "@/config/liveChat";
import {
  TURNSTILE_CONFIG_KEYS,
  parseTurnstileEnabled,
} from "@/config/turnstile";
import { invalidateGoogleAnalyticsConfigCache } from "@/lib/analytics/fetchGoogleAnalyticsConfig";
import { invalidateLiveChatConfigCache } from "@/lib/liveChat/fetchLiveChatConfig";
import { invalidateTurnstileConfigCache } from "@/lib/auth/fetchTurnstileConfig";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

const THIRD_PARTY_CONFIG_KEYS = [
  GOOGLE_ANALYTICS_CONFIG_KEYS.measurementId,
  LIVE_CHAT_CONFIG_KEYS.enabled,
  TURNSTILE_CONFIG_KEYS.enabled,
  TURNSTILE_CONFIG_KEYS.siteKey,
  TURNSTILE_CONFIG_KEYS.secret,
];

export default function ThirdPartyServicesPage() {
  const t = useTranslations("admin");
  const locale = useLocale();
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [measurementId, setMeasurementId] = useState("");
  const [chatEnabled, setChatEnabled] = useState(false);
  const [turnstileEnabled, setTurnstileEnabled] = useState(false);
  const [siteKeyConfigured, setSiteKeyConfigured] = useState(false);
  const [secretConfigured, setSecretConfigured] = useState(false);
  const [savedMeasurementId, setSavedMeasurementId] = useState("");
  const [savedTurnstileEnabled, setSavedTurnstileEnabled] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setLoaded(false);
    setError("");
    try {
      const config = await getGen3AdminConfig(THIRD_PARTY_CONFIG_KEYS);
      const nextMeasurementId = normalizeGaMeasurementId(
        config.values[GOOGLE_ANALYTICS_CONFIG_KEYS.measurementId],
      );
      const nextChatEnabled = parseLiveChatEnabledValue(
        config.values[LIVE_CHAT_CONFIG_KEYS.enabled],
      );
      const nextTurnstileEnabled = parseTurnstileEnabled(
        config.values[TURNSTILE_CONFIG_KEYS.enabled],
      );
      setSiteKeyConfigured(
        Boolean(config.secrets[TURNSTILE_CONFIG_KEYS.siteKey]),
      );
      setMeasurementId(nextMeasurementId);
      setChatEnabled(nextChatEnabled);
      setTurnstileEnabled(nextTurnstileEnabled);
      setSecretConfigured(
        Boolean(config.secrets[TURNSTILE_CONFIG_KEYS.secret]),
      );
      setSavedMeasurementId(nextMeasurementId);
      setSavedTurnstileEnabled(nextTurnstileEnabled);
      setLoaded(true);
    } catch (err) {
      console.error(err);
      setError(t("system.thirdParty.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    setMessage("");
    setError("");

    const gaValidation = validateGaMeasurementId(measurementId);
    if (!gaValidation.ok) {
      setError(t("system.googleAnalytics.invalidId"));
      return;
    }

    if (turnstileEnabled && !siteKeyConfigured) {
      setError(t("system.turnstile.siteKeyRequired"));
      return;
    }
    if (turnstileEnabled && !secretConfigured) {
      setError(t("system.turnstile.secretRequired"));
      return;
    }

    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
      await saveGen3ConfigEntries([
        {
          key: GOOGLE_ANALYTICS_CONFIG_KEYS.measurementId,
          value: gaValidation.measurementId,
        },
        {
          key: LIVE_CHAT_CONFIG_KEYS.enabled,
          value: String(chatEnabled),
        },
        {
          key: TURNSTILE_CONFIG_KEYS.enabled,
          value: turnstileEnabled ? "true" : "false",
        },
      ]);

      setMeasurementId(gaValidation.measurementId);
      setSavedMeasurementId(gaValidation.measurementId);
      setSavedTurnstileEnabled(turnstileEnabled);
      invalidateGoogleAnalyticsConfigCache();
      invalidateLiveChatConfigCache();
      invalidateTurnstileConfigCache();
      await revalidateStorefront("site");
      setMessage(t("system.thirdParty.saveSuccess"));
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error ? err.message : t("system.thirdParty.saveFailed"),
      );
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  const gaConfigured = Boolean(savedMeasurementId.trim());
  const turnstileConfigured =
    savedTurnstileEnabled && siteKeyConfigured && secretConfigured;
  const pathSeparator = locale === "zh" ? "、" : ", ";

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader
        title={t("system.thirdParty.title")}
        subtitle={t("system.thirdParty.intro")}
      />

      {message && (
        <AdminSuccessDialog
          open={Boolean(message)}
          message={message}
          onConfirm={() => setMessage("")}
        />
      )}
      {error && (
        <AdminErrorDialog
          message={error}
          action={
            !loaded ? (
              <Button color="inherit" size="small" onClick={() => void load()}>
                {t("common.retry")}
              </Button>
            ) : undefined
          }
          onClose={loaded ? () => setError("") : undefined}
        />
      )}

      {loading ? (
        <AdminLoading variant="section" />
      ) : loaded ? (
        <div className="admin-form">
          <AdminFormSection
            title={t("system.googleAnalytics.title")}
            titleHint={t("system.googleAnalytics.behaviorNote")}
          >
            <Typography variant="body2" color="text.secondary">
              {t("system.googleAnalytics.intro")}
            </Typography>
            <TextField
              label={t("system.googleAnalytics.measurementId")}
              fullWidth
              value={measurementId}
              disabled={saving}
              onChange={(event) => setMeasurementId(event.target.value)}
              placeholder="G-XXXXXXXXXX"
              helperText={t("system.googleAnalytics.measurementIdHelper")}
              slotProps={{
                htmlInput: { spellCheck: false, autoCapitalize: "characters" },
              }}
            />
            <Typography variant="caption" color="text.secondary">
              {gaConfigured
                ? t("system.googleAnalytics.usingCustomConfig")
                : t("system.googleAnalytics.notConfigured")}
            </Typography>
          </AdminFormSection>

          <AdminFormSection
            title={t("system.liveChat.title")}
            titleHint={t("system.liveChat.excludeNote", {
              paths: LIVE_CHAT_EXCLUDED_PATH_SEGMENTS.join(pathSeparator),
            })}
          >
            <Typography variant="body2" color="text.secondary">
              {t("system.liveChat.intro")}
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={chatEnabled}
                  disabled={saving}
                  onChange={(event) => setChatEnabled(event.target.checked)}
                />
              }
              label={t("system.liveChat.enable")}
            />
          </AdminFormSection>

          <AdminFormSection
            title={t("system.turnstile.title")}
            titleHint={t("system.turnstile.behaviorNote")}
          >
            <Typography variant="body2" color="text.secondary">
              {t("system.turnstile.intro")}
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={turnstileEnabled}
                  disabled={saving}
                  onChange={(event) =>
                    setTurnstileEnabled(event.target.checked)
                  }
                />
              }
              label={t("system.turnstile.enable")}
            />
            <Typography variant="body2" color="text.secondary">
              {turnstileEnabled
                ? t("system.turnstile.enabledHint")
                : t("system.turnstile.disabledHint")}
            </Typography>
            <SecretHelp />
            <SecretStatus
              name="turnstileSiteKey"
              configured={siteKeyConfigured}
            />
            <SecretStatus
              name="turnstileSecret"
              configured={secretConfigured}
            />
            <Typography variant="caption" color="text.secondary">
              {turnstileConfigured
                ? t("system.turnstile.usingCustomConfig")
                : t("system.turnstile.notConfigured")}
            </Typography>
          </AdminFormSection>

          <AdminFormActions>
            <Button
              variant="contained"
              onClick={() => void handleSave()}
              disabled={saving}
            >
              {saving
                ? t("common.saving")
                : t("system.thirdParty.saveSettings")}
            </Button>
          </AdminFormActions>
        </div>
      ) : null}
    </AdminPage>
  );
}
