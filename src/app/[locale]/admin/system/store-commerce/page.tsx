"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Button,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminFormActions from "@/components/admin/AdminFormActions";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import {
  getGen3StorefrontConfig,
  saveGen3StorefrontConfig,
} from "@/lib/admin/gen3StorefrontConfig";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import {
  STORE_COMMERCE_CONFIG_KEYS,
  STORE_CURRENCIES,
  getDefaultStoreCommerceSettings,
  mergeStoreCommerceFromConfig,
  type StoreCommerceSettings,
  type StoreCurrency,
} from "@/config/storeCommerce";
import { CHECKOUT_CONFIG_KEYS } from "@/config/checkoutSettings";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

async function loadSettings(): Promise<StoreCommerceSettings> {
  const keys = [
    ...Object.values(STORE_COMMERCE_CONFIG_KEYS),
    CHECKOUT_CONFIG_KEYS.guestEnabled,
  ];
  const entries = await Promise.all(
    keys.map(async (key) => {
      const { data } = await getGen3StorefrontConfig({ key });
      return [key, data?.value ?? ""] as const;
    }),
  );
  return mergeStoreCommerceFromConfig(Object.fromEntries(entries));
}

async function saveSettings(settings: StoreCommerceSettings) {
  await saveGen3StorefrontConfig({
    key: STORE_COMMERCE_CONFIG_KEYS.currency,
    value: settings.currency,
    description: "Storefront checkout currency (USD, EUR, HKD)",
    category: "commerce",
  });
  await saveGen3StorefrontConfig({
    key: STORE_COMMERCE_CONFIG_KEYS.taxEnabled,
    value: settings.taxEnabled ? "true" : "false",
    description:
      "Add tax line at checkout (off = use tax-inclusive list prices)",
    category: "commerce",
  });
  await saveGen3StorefrontConfig({
    key: STORE_COMMERCE_CONFIG_KEYS.taxRate,
    value: String(settings.taxRate),
    description: "Tax rate percent on merchandise subtotal after discounts",
    category: "commerce",
  });
  await saveGen3StorefrontConfig({
    key: CHECKOUT_CONFIG_KEYS.guestEnabled,
    value: settings.guestCheckoutEnabled ? "true" : "false",
    description: "Allow checkout without an account",
    category: "commerce",
  });
}

export default function StoreCommerceSettingsPage() {
  const t = useTranslations("admin");
  const router = useRouter();
  const defaults = getDefaultStoreCommerceSettings();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currency, setCurrency] = useState<StoreCurrency>(defaults.currency);
  const [taxEnabled, setTaxEnabled] = useState(defaults.taxEnabled);
  const [taxRate, setTaxRate] = useState(String(defaults.taxRate));
  const [guestCheckoutEnabled, setGuestCheckoutEnabled] = useState(
    defaults.guestCheckoutEnabled,
  );
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const settings = await loadSettings();
      setCurrency(settings.currency);
      setTaxEnabled(settings.taxEnabled);
      setTaxRate(String(settings.taxRate));
      setGuestCheckoutEnabled(settings.guestCheckoutEnabled);
    } catch (err) {
      console.error(err);
      setError(t("system.storeCommerce.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async () => {
    const rate = Number(taxRate);
    if (taxEnabled && (!Number.isFinite(rate) || rate < 0 || rate > 100)) {
      setError(t("system.storeCommerce.invalidTaxRate"));
      return;
    }
    setSaving(true);
    startNavigationProgress({ hold: true });
    setMessage("");
    setError("");
    try {
      await saveSettings({
        currency,
        taxEnabled,
        taxRate: taxEnabled ? rate : 0,
        guestCheckoutEnabled,
      });
      await revalidateStorefront("site");
      router.refresh();
      setMessage(t("system.storeCommerce.saveSuccess"));
    } catch (err) {
      console.error(err);
      setError(t("system.storeCommerce.saveFailed"));
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader
        title={t("system.storeCommerce.title")}
        subtitle={t("system.storeCommerce.intro")}
      />

      <AdminSuccessDialog
        open={Boolean(message)}
        message={message}
        onConfirm={() => setMessage("")}
      />
      {error ? (
        <AdminErrorDialog message={error} onClose={() => setError("")} />
      ) : null}

      {loading ? (
        <AdminLoading variant="section" />
      ) : (
        <div className="admin-form">
          <AdminFormSection title={t("system.storeCommerce.currency")}>
            <TextField
              select
              label={t("system.storeCommerce.currency")}
              value={currency}
              onChange={(e) => setCurrency(e.target.value as StoreCurrency)}
              sx={{ maxWidth: 280 }}
              helperText={t("system.storeCommerce.currencyHelper")}
            >
              {STORE_CURRENCIES.map((code) => (
                <MenuItem key={code} value={code}>
                  {code}
                </MenuItem>
              ))}
            </TextField>
          </AdminFormSection>

          <AdminFormSection title={t("system.storeCommerce.sectionTax")}>
            <FormControlLabel
              control={
                <Switch
                  checked={taxEnabled}
                  onChange={(e) => setTaxEnabled(e.target.checked)}
                />
              }
              label={t("system.storeCommerce.taxEnabled")}
            />
            {taxEnabled ? (
              <TextField
                label={t("system.storeCommerce.taxRate")}
                type="number"
                value={taxRate}
                onChange={(e) => setTaxRate(e.target.value)}
                slotProps={{ htmlInput: { min: 0, max: 100, step: 0.1 } }}
                sx={{ maxWidth: 200 }}
                helperText={t("system.storeCommerce.taxRateHelper")}
              />
            ) : (
              <Typography variant="body2" color="text.secondary">
                {t("system.storeCommerce.taxOffHint")}
              </Typography>
            )}
          </AdminFormSection>

          <AdminFormSection title={t("system.storeCommerce.sectionGuest")}>
            <FormControlLabel
              control={
                <Switch
                  checked={guestCheckoutEnabled}
                  onChange={(e) => setGuestCheckoutEnabled(e.target.checked)}
                />
              }
              label={t("system.storeCommerce.guestCheckout")}
            />
            <Typography variant="body2" color="text.secondary">
              {t("system.storeCommerce.guestCheckoutHelper")}
            </Typography>
          </AdminFormSection>
          <AdminFormActions>
            <Button variant="contained" onClick={handleSave} disabled={saving}>
              {saving
                ? t("system.storeCommerce.saving")
                : t("system.storeCommerce.save")}
            </Button>
            <Button
              variant="outlined"
              onClick={() => void load()}
              disabled={saving}
            >
              {t("system.storeCommerce.reload")}
            </Button>
          </AdminFormActions>
        </div>
      )}
    </AdminPage>
  );
}
