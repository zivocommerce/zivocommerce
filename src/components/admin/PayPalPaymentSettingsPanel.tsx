"use client";

import { useTranslations } from "next-intl";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useState,
} from "react";
import {
  Alert,
  Box,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import AdminLoading from "@/components/admin/AdminLoading";
import { getGen3AdminConfigEntry } from "@/lib/admin/gen3AdminConfig";
import {
  upsertSystemConfigsSequential,
  type UpsertSystemConfigInput,
} from "@/lib/admin/upsertSystemConfig";
import {
  shouldWriteSystemConfig,
  storedConfigValue,
} from "@/lib/admin/systemConfigWrite";
import {
  PAYMENT_CONFIG_KEYS,
  type PaymentMode,
  validatePaymentMode,
} from "@/config/paymentProviders";

export type PayPalPaymentSettingsHandle = {
  save: () => Promise<void>;
  reload: () => Promise<void>;
  assertReadyToSave: () => void;
};

type Props = {
  embedded?: boolean;
  onReadyChange?: (ready: boolean) => void;
};

const PayPalPaymentSettingsPanel = forwardRef<
  PayPalPaymentSettingsHandle,
  Props
>(function PayPalPaymentSettingsPanel(
  { embedded = false, onReadyChange },
  ref,
) {
  const t = useTranslations("admin");
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<PaymentMode>("test");
  const [testClientId, setTestClientId] = useState("");
  const [liveClientId, setLiveClientId] = useState("");
  const [testSecretConfigured, setTestSecretConfigured] = useState(false);
  const [liveSecretConfigured, setLiveSecretConfigured] = useState(false);
  const [loadedEnabled, setLoadedEnabled] = useState<string | null>(null);
  const [loadedMode, setLoadedMode] = useState<string | null>(null);
  const [loadedTestClientId, setLoadedTestClientId] = useState<string | null>(
    null,
  );
  const [loadedLiveClientId, setLoadedLiveClientId] = useState<string | null>(
    null,
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [
        enabledCfg,
        modeCfg,
        testIdCfg,
        testSecretCfg,
        liveIdCfg,
        liveSecretCfg,
      ] = await Promise.all([
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.paypalEnabled),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.paypalMode),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.paypalTestClientId),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.paypalTestClientSecret),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.paypalLiveClientId),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.paypalLiveClientSecret),
      ]);
      const nextEnabled = storedConfigValue(enabledCfg.data);
      const nextModeRaw = storedConfigValue(modeCfg.data);
      const nextMode = nextModeRaw || "test";
      setLoadedEnabled(nextEnabled);
      setLoadedMode(nextModeRaw);
      setEnabled(nextEnabled === "true");
      setMode(validatePaymentMode(nextMode) ? nextMode : "test");
      const nextTestId = storedConfigValue(testIdCfg.data);
      const nextLiveId = storedConfigValue(liveIdCfg.data);
      setTestClientId(nextTestId ?? "");
      setLiveClientId(nextLiveId ?? "");
      setLoadedTestClientId(nextTestId);
      setLoadedLiveClientId(nextLiveId);
      setTestSecretConfigured(Boolean(testSecretCfg.data?.value?.trim()));
      setLiveSecretConfigured(Boolean(liveSecretCfg.data?.value?.trim()));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    onReadyChange?.(!loading);
  }, [loading, onReadyChange]);

  const assertReadyToSave = useCallback(() => {
    if (loading) {
      throw new Error(t("system.paypalPayment.notReadyYet"));
    }
    if (enabled) {
      const clientId = mode === "test" ? testClientId : liveClientId;
      const secretConfigured =
        mode === "test" ? testSecretConfigured : liveSecretConfigured;
      if (!clientId.trim() || !secretConfigured) {
        throw new Error(
          mode === "live"
            ? t("system.paypalPayment.liveKeysRequired")
            : t("system.paypalPayment.keysRequired"),
        );
      }
    }
  }, [
    enabled,
    liveClientId,
    liveSecretConfigured,
    loading,
    mode,
    t,
    testClientId,
    testSecretConfigured,
  ]);

  useImperativeHandle(
    ref,
    () => ({
      reload: load,
      assertReadyToSave,
      save: async () => {
        assertReadyToSave();
        const writes: UpsertSystemConfigInput[] = [];
        const enabledValue = enabled ? "true" : "false";
        if (shouldWriteSystemConfig(loadedEnabled, enabledValue, "false")) {
          writes.push({
            key: PAYMENT_CONFIG_KEYS.paypalEnabled,
            value: enabledValue,
            description: t("system.paypalPayment.configKeys.enabled"),
            category: "payment",
          });
        }
        if (shouldWriteSystemConfig(loadedMode, mode, "test")) {
          writes.push({
            key: PAYMENT_CONFIG_KEYS.paypalMode,
            value: mode,
            description: t("system.paypalPayment.configKeys.mode"),
            category: "payment",
          });
        }
        if (
          shouldWriteSystemConfig(loadedTestClientId, testClientId.trim(), "")
        ) {
          writes.push({
            key: PAYMENT_CONFIG_KEYS.paypalTestClientId,
            value: testClientId.trim(),
            description: t("system.paypalPayment.configKeys.testClientId"),
            category: "payment",
          });
        }
        if (
          shouldWriteSystemConfig(loadedLiveClientId, liveClientId.trim(), "")
        ) {
          writes.push({
            key: PAYMENT_CONFIG_KEYS.paypalLiveClientId,
            value: liveClientId.trim(),
            description: t("system.paypalPayment.configKeys.liveClientId"),
            category: "payment",
          });
        }
        if (writes.length) await upsertSystemConfigsSequential(writes);
        setLoadedEnabled(enabledValue);
        setLoadedMode(mode);
        setLoadedTestClientId(testClientId.trim());
        setLoadedLiveClientId(liveClientId.trim());
      },
    }),
    [
      assertReadyToSave,
      enabled,
      liveClientId,
      load,
      loadedEnabled,
      loadedLiveClientId,
      loadedMode,
      loadedTestClientId,
      mode,
      t,
      testClientId,
    ],
  );

  if (loading) {
    return <AdminLoading variant="section" />;
  }

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      {!embedded ? (
        <>
          <Typography variant="h6">
            {t("system.paypalPayment.title")}
          </Typography>
          <Alert severity="info">{t("system.paypalPayment.intro")}</Alert>
        </>
      ) : null}
      <FormControlLabel
        control={
          <Switch
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
        }
        label={t("system.paypalPayment.enable")}
      />
      <FormControl size="small" sx={{ maxWidth: 240 }}>
        <InputLabel>{t("system.paypalPayment.mode")}</InputLabel>
        <Select
          label={t("system.paypalPayment.mode")}
          value={mode}
          onChange={(e) => setMode(e.target.value as PaymentMode)}
        >
          <MenuItem value="test">{t("system.paypalPayment.modeTest")}</MenuItem>
          <MenuItem value="live">{t("system.paypalPayment.modeLive")}</MenuItem>
        </Select>
      </FormControl>
      <Typography variant="subtitle2">
        {t("system.paypalPayment.sandboxKeys")}
      </Typography>
      <TextField
        label={t("system.paypalPayment.clientId")}
        value={testClientId}
        onChange={(e) => setTestClientId(e.target.value)}
        size="small"
        fullWidth
      />
      <Typography variant="body2" color="text.secondary">
        {t("system.paypalPayment.clientSecret")}:{" "}
        {testSecretConfigured
          ? t("system.paypalPayment.secretConfigured")
          : t("system.paypalPayment.secretMissing")}
      </Typography>
      <Typography variant="subtitle2">
        {t("system.paypalPayment.liveKeys")}
      </Typography>
      <TextField
        label={t("system.paypalPayment.clientId")}
        value={liveClientId}
        onChange={(e) => setLiveClientId(e.target.value)}
        size="small"
        fullWidth
      />
      <Typography variant="body2" color="text.secondary">
        {t("system.paypalPayment.clientSecret")}:{" "}
        {liveSecretConfigured
          ? t("system.paypalPayment.secretConfigured")
          : t("system.paypalPayment.secretMissing")}
      </Typography>
      <Alert severity="success">{t("system.paypalPayment.sandboxHint")}</Alert>
    </Box>
  );
});

export default PayPalPaymentSettingsPanel;
