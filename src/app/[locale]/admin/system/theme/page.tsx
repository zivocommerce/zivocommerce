"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  MenuItem,
  Slider,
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
import { SITE_CONFIG_KEYS } from "@/config/siteSettings";
import { localizedPath } from "@/i18n/localizedPath";
import { useStorefrontLocale } from "@/lib/admin/useAdminPaths";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import {
  BORDER_WIDTH_MAX,
  BORDER_WIDTH_MIN,
  COLOR_CONTROLS,
  DEFAULT_THEME_CHOICE,
  FONT_OPTIONS,
  RADIUS_MAX,
  RADIUS_MIN,
  SCALE_CONTROLS,
  THEME_PRESETS,
  TITLE_SCALE_MAX,
  TITLE_SCALE_MIN,
  TRACKING_MAX,
  TRACKING_MIN,
  colorsFromPreset,
  formatThemeChoice,
  normalizeThemeChoice,
  parseThemeChoice,
  type FontId,
  type ThemeChoice,
  type ThemePresetId,
} from "@/lib/theme/themePresets";
import {
  getGen3StorefrontConfig,
  saveGen3StorefrontConfig,
} from "@/lib/admin/gen3StorefrontConfig";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

function readStoredTheme(value: string | null | undefined): ThemeChoice | null {
  if (!value?.trim()) return null;
  try {
    return normalizeThemeChoice(JSON.parse(value));
  } catch {
    return null;
  }
}

export default function ThemeSettingsPage() {
  const t = useTranslations("admin");
  const locale = useStorefrontLocale();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [studioSaving, setStudioSaving] = useState(false);
  const [studioEnabled, setStudioEnabled] = useState(false);
  const [studioReady, setStudioReady] = useState(false);
  const [choice, setChoice] = useState<ThemeChoice>(DEFAULT_THEME_CHOICE);
  const [draft, setDraft] = useState("");
  const [hasCustomConfig, setHasCustomConfig] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const choiceRef = useRef(choice);
  choiceRef.current = choice;

  const applyChoice = useCallback((next: ThemeChoice, text?: string) => {
    choiceRef.current = next;
    setChoice(next);
    setDraft(text ?? formatThemeChoice(next));
  }, []);

  const update = useCallback(
    (patch: Partial<ThemeChoice>) => {
      applyChoice({ ...choiceRef.current, ...patch });
    },
    [applyChoice],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [themeCfg, studioCfg] = await Promise.all([
        getGen3StorefrontConfig({ key: SITE_CONFIG_KEYS.theme }),
        getGen3StorefrontConfig({
          key: SITE_CONFIG_KEYS.themeStudio,
        }),
      ]);
      if (themeCfg.errors?.length || studioCfg.errors?.length) {
        throw new Error(
          themeCfg.errors?.[0]?.message ||
            studioCfg.errors?.[0]?.message ||
            t("system.theme.loadFailed"),
        );
      }
      const stored = readStoredTheme(themeCfg.data?.value);
      applyChoice(stored ?? DEFAULT_THEME_CHOICE, stored ? undefined : "");
      const enabled = studioCfg.data?.value?.trim() === "true";
      setStudioEnabled(enabled);
      setStudioReady(enabled);
      setHasCustomConfig(Boolean(themeCfg.data?.value?.trim()));
    } catch (err) {
      console.error(err);
      setError(t("system.theme.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [applyChoice, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const saveStudio = async (enabled: boolean) => {
    const previous = !enabled;
    setError("");
    setStudioEnabled(enabled);
    if (!enabled) setStudioReady(false);
    setStudioSaving(true);
    try {
      await saveGen3StorefrontConfig({
        key: SITE_CONFIG_KEYS.themeStudio,
        value: enabled ? "true" : "false",
        description: "Show the storefront theme studio to signed-in admins",
        category: "site",
      });
      const refreshed = await revalidateStorefront("site");
      if (!refreshed) {
        throw new Error(t("system.theme.saveFailed"));
      }
      if (enabled) setStudioReady(true);
    } catch (err) {
      console.error(err);
      setStudioEnabled(previous);
      setStudioReady(previous);
      setError(
        err instanceof Error ? err.message : t("system.theme.saveFailed"),
      );
    } finally {
      setStudioSaving(false);
    }
  };

  const handleSave = async () => {
    setMessage("");
    setError("");
    const text = draft.trim();
    let themeValue = "";
    if (text) {
      const parsed = parseThemeChoice(text);
      if (!parsed) {
        setError(t("system.theme.invalidConfig"));
        return;
      }
      themeValue = JSON.stringify(parsed);
    }
    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
      await saveGen3StorefrontConfig({
        key: SITE_CONFIG_KEYS.theme,
        value: themeValue,
        description: "Published storefront theme JSON",
        category: "site",
      });
      const refreshed = await revalidateStorefront("site");
      if (!refreshed) {
        throw new Error(t("system.theme.saveFailed"));
      }
      setHasCustomConfig(Boolean(themeValue));
      setMessage(t("system.theme.saveSuccess"));
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error ? err.message : t("system.theme.saveFailed"),
      );
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader
        title={t("system.theme.title")}
        subtitle={t("system.theme.intro")}
      />

      <Alert severity="info" sx={{ mb: 2 }}>
        {t("system.theme.behaviorNote")}
      </Alert>

      {message ? (
        <AdminSuccessDialog
          open={Boolean(message)}
          message={message}
          onConfirm={() => setMessage("")}
        />
      ) : null}
      {error ? (
        <AdminErrorDialog message={error} onClose={() => setError("")} />
      ) : null}

      {loading ? (
        <AdminLoading variant="section" />
      ) : (
        <div className="admin-form">
          <AdminFormSection title={t("system.theme.enable")}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={studioEnabled}
                    disabled={studioSaving}
                    onChange={(event) => void saveStudio(event.target.checked)}
                  />
                }
                label={t("system.theme.enable")}
              />
              {studioReady ? (
                <Button
                  component={Link}
                  href={localizedPath(locale, "/")}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="outlined"
                  size="small"
                >
                  {t("system.theme.openStorefront")}
                </Button>
              ) : null}
            </Box>
            <Typography variant="body2" color="text.secondary">
              {t("system.theme.enabledHint")}
            </Typography>
          </AdminFormSection>

          <AdminFormSection title={t("system.theme.carouselLayout")}>
            <TextField
              select
              fullWidth
              size="small"
              label={t("system.theme.carouselLayout")}
              value={choice.carouselLayout}
              onChange={(event) =>
                update({
                  carouselLayout:
                    event.target.value === "split" ? "split" : "immersive",
                })
              }
              helperText={t("system.theme.carouselHint")}
            >
              <MenuItem value="immersive">
                {t("system.theme.immersive")}
              </MenuItem>
              <MenuItem value="split">{t("system.theme.split")}</MenuItem>
            </TextField>
          </AdminFormSection>

          <AdminFormSection title={t("system.theme.preset")}>
            <TextField
              select
              fullWidth
              size="small"
              label={t("system.theme.preset")}
              value={choice.presetId}
              onChange={(event) => {
                const presetId = event.target.value as ThemePresetId;
                update({ presetId, colors: colorsFromPreset(presetId) });
              }}
            >
              {THEME_PRESETS.map((preset) => (
                <MenuItem key={preset.id} value={preset.id}>
                  {preset.label}
                </MenuItem>
              ))}
            </TextField>

            <Typography variant="subtitle2">
              {t("system.theme.colors")}
            </Typography>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(140px, 1fr))",
                gap: 1.5,
              }}
            >
              {COLOR_CONTROLS.map((control) => (
                <Box
                  key={control.key}
                  sx={{ display: "flex", alignItems: "center", gap: 1 }}
                >
                  <input
                    type="color"
                    aria-label={control.label}
                    value={choice.colors[control.key]}
                    onChange={(event) =>
                      update({
                        colors: {
                          ...choiceRef.current.colors,
                          [control.key]: event.target.value,
                        },
                      })
                    }
                  />
                  <Typography variant="body2">{control.label}</Typography>
                </Box>
              ))}
            </Box>
          </AdminFormSection>

          <AdminFormSection title={t("system.theme.type")}>
            <Box
              sx={{ display: "grid", gap: 2, gridTemplateColumns: "1fr 1fr" }}
            >
              {(
                [
                  ["fontBody", "Body font"],
                  ["fontTitle", "Title font"],
                ] as const
              ).map(([key, label]) => (
                <TextField
                  key={key}
                  select
                  size="small"
                  label={label}
                  value={choice[key]}
                  onChange={(event) =>
                    update({ [key]: event.target.value as FontId })
                  }
                >
                  {FONT_OPTIONS.map((font) => (
                    <MenuItem key={font.id} value={font.id}>
                      {font.label}
                    </MenuItem>
                  ))}
                </TextField>
              ))}
            </Box>
            {SCALE_CONTROLS.map((control) => (
              <Box key={control.key}>
                <Typography variant="body2">
                  {control.label} {Math.round(choice.scales[control.key] * 100)}
                  %
                </Typography>
                <Slider
                  min={TITLE_SCALE_MIN}
                  max={TITLE_SCALE_MAX}
                  step={0.05}
                  value={choice.scales[control.key]}
                  onChange={(_, value) => {
                    const next = Array.isArray(value) ? value[0] : value;
                    update({
                      scales: {
                        ...choiceRef.current.scales,
                        [control.key]: next,
                      },
                    });
                  }}
                />
              </Box>
            ))}
          </AdminFormSection>

          <AdminFormSection title={t("system.theme.spacing")}>
            {(
              [
                [
                  "leading",
                  "Line height",
                  choice.leading,
                  TITLE_SCALE_MIN,
                  TITLE_SCALE_MAX,
                  0.05,
                  "%",
                ],
                [
                  "space",
                  "Spacing",
                  choice.space,
                  TITLE_SCALE_MIN,
                  TITLE_SCALE_MAX,
                  0.05,
                  "%",
                ],
                [
                  "borderWidth",
                  "Border width",
                  choice.borderWidth,
                  BORDER_WIDTH_MIN,
                  BORDER_WIDTH_MAX,
                  1,
                  "px",
                ],
                [
                  "radius",
                  "Radius",
                  choice.radius,
                  RADIUS_MIN,
                  RADIUS_MAX,
                  1,
                  "px",
                ],
                [
                  "tracking",
                  "Tracking",
                  choice.tracking,
                  TRACKING_MIN,
                  TRACKING_MAX,
                  0.01,
                  "em",
                ],
              ] as const
            ).map(([key, label, value, min, max, step, unit]) => (
              <Box key={key}>
                <Typography variant="body2">
                  {label}{" "}
                  {unit === "%"
                    ? `${Math.round(value * 100)}%`
                    : unit === "em"
                      ? `${value.toFixed(2)}em`
                      : `${value}px`}
                </Typography>
                <Slider
                  min={min}
                  max={max}
                  step={step}
                  value={value}
                  onChange={(_, nextValue) => {
                    const next = Array.isArray(nextValue)
                      ? nextValue[0]
                      : nextValue;
                    update({ [key]: next });
                  }}
                />
              </Box>
            ))}
          </AdminFormSection>

          <AdminFormSection title={t("system.theme.config")}>
            <TextField
              fullWidth
              multiline
              minRows={8}
              value={draft}
              helperText={t("system.theme.configHelper")}
              onChange={(event) => {
                const text = event.target.value;
                setDraft(text);
                const parsed = parseThemeChoice(text);
                if (!parsed) return;
                choiceRef.current = parsed;
                setChoice(parsed);
              }}
            />
          </AdminFormSection>

          <AdminFormActions>
            <Button variant="contained" onClick={handleSave} disabled={saving}>
              {saving ? t("common.saving") : t("system.theme.saveSettings")}
            </Button>
            <Button
              variant="outlined"
              onClick={() => applyChoice(DEFAULT_THEME_CHOICE, "")}
              disabled={saving}
            >
              {t("system.theme.reset")}
            </Button>
            <Typography variant="caption" color="text.secondary">
              {hasCustomConfig
                ? t("system.theme.usingCustomConfig")
                : t("system.theme.notConfigured")}
            </Typography>
          </AdminFormActions>
        </div>
      )}
    </AdminPage>
  );
}
