"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  TextField,
  Typography,
} from "@mui/material";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import {
  readGen3ShippingSettings,
  updateGen3ShippingSettings,
} from "@/lib/shipping/gen3Shipping";
import {
  getDefaultAllowedCountryCodes,
  sanitizeAllowedCountryCodes,
} from "@/config/shippingCountries";
import {
  SHIPPING_COUNTRIES,
  getShippingCountryAdminLabel,
  getCountryName,
} from "@/config/countries";
import { invalidateAllowedShippingCountriesCache } from "@/lib/shipping/fetchAllowedShippingCountries";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

export default function ShippingCountriesSettingsPage() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [hasCustomConfig, setHasCustomConfig] = useState(false);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { allowed_countries } = await readGen3ShippingSettings();
      const configured = allowed_countries
        ? sanitizeAllowedCountryCodes(allowed_countries)
        : null;
      const effective = configured ?? getDefaultAllowedCountryCodes();
      setSelected(new Set(effective));
      setHasCustomConfig(Boolean(configured));
    } catch (err) {
      console.error(err);
      setError(t("system.shippingCountries.loadFailed"));
      setSelected(new Set(getDefaultAllowedCountryCodes()));
      setHasCustomConfig(false);
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const filteredCountries = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return SHIPPING_COUNTRIES;
    return SHIPPING_COUNTRIES.filter((country) => {
      const zhName = getCountryName(country.code, "zh").toLowerCase();
      return (
        country.code.toLowerCase().includes(query) ||
        country.name.toLowerCase().includes(query) ||
        zhName.includes(query)
      );
    });
  }, [search]);

  const allVisibleSelected =
    filteredCountries.length > 0 &&
    filteredCountries.every((country) => selected.has(country.code));

  const toggleCountry = (code: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const handleSelectVisible = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      filteredCountries.forEach((country) => next.add(country.code));
      return next;
    });
  };

  const handleClearVisible = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      filteredCountries.forEach((country) => next.delete(country.code));
      return next;
    });
  };

  const handleResetDefault = () => {
    setSelected(new Set(getDefaultAllowedCountryCodes()));
    setHasCustomConfig(false);
    setMessage("");
    setError("");
  };

  const handleSave = async () => {
    const codes = sanitizeAllowedCountryCodes([...selected]);
    if (codes.length === 0) {
      setError(t("system.shippingCountries.selectAtLeastOne"));
      return;
    }

    setSaving(true);
    startNavigationProgress({ hold: true });
    setMessage("");
    setError("");
    try {
      await updateGen3ShippingSettings({ allowed_countries: codes });
      invalidateAllowedShippingCountriesCache();
      setHasCustomConfig(true);
      setMessage(
        t("system.shippingCountries.saveSuccess", { count: codes.length }),
      );
    } catch (err) {
      console.error(err);
      setError(t("system.shippingCountries.saveFailed"));
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader
        title={t("system.shippingCountries.title")}
        subtitle={
          <>
            {t("system.shippingCountries.intro")}
            {!hasCustomConfig && t("system.shippingCountries.usingDefaults")}
          </>
        }
      />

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

      <AdminFormSection title={t("system.shippingCountries.section")}>
        {loading ? (
          <AdminLoading variant="section" />
        ) : (
          <>
            <Box
              sx={{
                display: "flex",
                gap: 2,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <TextField
                size="small"
                label={t("system.shippingCountries.search")}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{ minWidth: 220, flex: 1 }}
              />
              <Typography variant="body2" color="text.secondary">
                {t("system.shippingCountries.selectedCount", {
                  selected: selected.size,
                  total: SHIPPING_COUNTRIES.length,
                })}
              </Typography>
            </Box>

            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              <Button
                size="small"
                variant="outlined"
                onClick={handleSelectVisible}
              >
                {t("system.shippingCountries.selectAllFiltered")}
              </Button>
              <Button
                size="small"
                variant="outlined"
                onClick={handleClearVisible}
              >
                {t("system.shippingCountries.deselectAllFiltered")}
              </Button>
              <Button size="small" onClick={handleResetDefault}>
                {t("system.shippingCountries.restoreDefaults")}
              </Button>
            </Box>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
                gap: 0.5,
                maxHeight: 420,
                overflowY: "auto",
                border: "1px solid var(--admin-border)",
                borderRadius: 1,
                p: 1,
              }}
            >
              <FormControlLabel
                sx={{ gridColumn: "1 / -1", px: 1 }}
                control={
                  <Checkbox
                    checked={allVisibleSelected}
                    indeterminate={
                      filteredCountries.some((c) => selected.has(c.code)) &&
                      !allVisibleSelected
                    }
                    onChange={() =>
                      allVisibleSelected
                        ? handleClearVisible()
                        : handleSelectVisible()
                    }
                  />
                }
                label={t("system.shippingCountries.currentFilter")}
              />
              {filteredCountries.map((country) => (
                <FormControlLabel
                  key={country.code}
                  sx={{ mx: 0, px: 1 }}
                  control={
                    <Checkbox
                      checked={selected.has(country.code)}
                      onChange={() => toggleCountry(country.code)}
                    />
                  }
                  label={getShippingCountryAdminLabel(country, adminLang)}
                />
              ))}
            </Box>

            <Box sx={{ display: "flex", gap: 2 }}>
              <Button
                variant="contained"
                onClick={handleSave}
                disabled={saving}
              >
                {saving
                  ? t("common.saving")
                  : t("system.shippingCountries.saveConfig")}
              </Button>
              <Button
                variant="outlined"
                onClick={() => void load()}
                disabled={saving}
              >
                {t("system.version.reload")}
              </Button>
            </Box>
          </>
        )}
      </AdminFormSection>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
