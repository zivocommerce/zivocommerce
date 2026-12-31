"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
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
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import {
  getGen3StorefrontConfig,
  saveGen3StorefrontConfig,
} from "@/lib/admin/gen3StorefrontConfig";
import {
  AFTER_SALES_CONFIG_KEYS,
  AFTER_SALES_WINDOW_DAYS_MAX,
  AFTER_SALES_WINDOW_DAYS_MIN,
  DEFAULT_AFTER_SALES_WINDOW_DAYS,
  parseAfterSalesEnabledValue,
  parseAfterSalesWindowDays,
} from "@/config/afterSales";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

async function saveAfterSalesSettings(input: {
  enabled: boolean;
  windowDays: number;
}) {
  await saveGen3StorefrontConfig({
    key: AFTER_SALES_CONFIG_KEYS.enabled,
    value: String(input.enabled),
    description: "Show storefront after-sales apply and return request pages",
    category: "afterSales",
  });
  await saveGen3StorefrontConfig({
    key: AFTER_SALES_CONFIG_KEYS.windowDays,
    value: String(input.windowDays),
    description: "Return/exchange window in days after delivery or shipment",
    category: "afterSales",
  });
}

export default function AfterSalesSettingsPage() {
  const t = useTranslations("admin");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [windowDays, setWindowDays] = useState(
    String(DEFAULT_AFTER_SALES_WINDOW_DAYS),
  );
  const [hasCustomConfig, setHasCustomConfig] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [enabledCfg, windowCfg] = await Promise.all([
        getGen3StorefrontConfig({
          key: AFTER_SALES_CONFIG_KEYS.enabled,
        }),
        getGen3StorefrontConfig({
          key: AFTER_SALES_CONFIG_KEYS.windowDays,
        }),
      ]);

      setEnabled(parseAfterSalesEnabledValue(enabledCfg.data?.value));
      setWindowDays(String(parseAfterSalesWindowDays(windowCfg.data?.value)));
      setHasCustomConfig(
        Boolean(enabledCfg.data?.value || windowCfg.data?.value),
      );
    } catch (err) {
      console.error(err);
      setError(t("system.afterSales.loadFailed"));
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
    const parsedDays = Number(windowDays.trim());
    if (
      !Number.isInteger(parsedDays) ||
      parsedDays < AFTER_SALES_WINDOW_DAYS_MIN ||
      parsedDays > AFTER_SALES_WINDOW_DAYS_MAX
    ) {
      setError(
        t("system.afterSales.invalidWindowDays", {
          min: AFTER_SALES_WINDOW_DAYS_MIN,
          max: AFTER_SALES_WINDOW_DAYS_MAX,
        }),
      );
      return;
    }

    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
      await saveAfterSalesSettings({
        enabled,
        windowDays: parsedDays,
      });
      await revalidateStorefront("site");
      setHasCustomConfig(true);
      setMessage(t("system.afterSales.saveSuccess"));
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error ? err.message : t("system.afterSales.saveFailed"),
      );
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader
        title={t("system.afterSales.title")}
        subtitle={t("system.afterSales.intro")}
      />

      <Alert severity="info" sx={{ mb: 2 }}>
        {t("system.afterSales.behaviorNote")}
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

      <AdminFormSection title={t("system.afterSales.section")}>
        {loading ? (
          <AdminLoading variant="section" />
        ) : (
          <>
            <FormControlLabel
              control={
                <Switch
                  checked={enabled}
                  onChange={(event) => setEnabled(event.target.checked)}
                />
              }
              label={t("system.afterSales.enable")}
            />

            <Typography variant="body2" color="text.secondary">
              {enabled
                ? t("system.afterSales.enabledHint", {
                    days: Number(windowDays) || DEFAULT_AFTER_SALES_WINDOW_DAYS,
                  })
                : t("system.afterSales.disabledHint")}
            </Typography>

            <TextField
              type="number"
              label={t("system.afterSales.windowDays")}
              value={windowDays}
              onChange={(event) => setWindowDays(event.target.value)}
              fullWidth
              slotProps={{
                htmlInput: {
                  min: AFTER_SALES_WINDOW_DAYS_MIN,
                  max: AFTER_SALES_WINDOW_DAYS_MAX,
                  step: 1,
                },
              }}
              helperText={t("system.afterSales.windowDaysHelper", {
                min: AFTER_SALES_WINDOW_DAYS_MIN,
                max: AFTER_SALES_WINDOW_DAYS_MAX,
              })}
              sx={{ maxWidth: 360 }}
            />

            <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
              <Button
                variant="contained"
                onClick={handleSave}
                disabled={saving}
              >
                {saving
                  ? t("common.saving")
                  : t("system.afterSales.saveSettings")}
              </Button>
              {hasCustomConfig ? (
                <Typography variant="caption" color="text.secondary">
                  {t("system.afterSales.usingCustomConfig")}
                </Typography>
              ) : (
                <Typography variant="caption" color="text.secondary">
                  {t("system.afterSales.notConfigured")}
                </Typography>
              )}
            </Box>
          </>
        )}
      </AdminFormSection>
    </AdminPage>
  );
}
