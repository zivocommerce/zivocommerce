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
  stripePublishablePrefix,
  type PaymentMode,
  validatePaymentMode,
  validateStripePublishableKey,
} from "@/config/paymentProviders";

export type StripePaymentSettingsHandle = {
  save: () => Promise<void>;
  reload: () => Promise<void>;
  assertReadyToSave: () => void;
};

type Props = {
  embedded?: boolean;
  onReadyChange?: (ready: boolean) => void;
  /** Stable shop-domain webhook URL (preferred for Stripe Dashboard). */
  webhookUrl?: string;
};

const StripePaymentSettingsPanel = forwardRef<
  StripePaymentSettingsHandle,
  Props
>(function StripePaymentSettingsPanel(
  { embedded = false, onReadyChange, webhookUrl = "" },
  ref,
) {
  const t = useTranslations("admin");
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [mode, setMode] = useState<PaymentMode>("test");
  const [testPk, setTestPk] = useState("");
  const [livePk, setLivePk] = useState("");
  const [testSkConfigured, setTestSkConfigured] = useState(false);
  const [testWhConfigured, setTestWhConfigured] = useState(false);
  const [liveSkConfigured, setLiveSkConfigured] = useState(false);
  const [liveWhConfigured, setLiveWhConfigured] = useState(false);
  const [loadedEnabled, setLoadedEnabled] = useState<string | null>(null);
  const [loadedMode, setLoadedMode] = useState<string | null>(null);
  const [loadedTestPk, setLoadedTestPk] = useState<string | null>(null);
  const [loadedLivePk, setLoadedLivePk] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [
        enabledCfg,
        modeCfg,
        testPkCfg,
        testSkCfg,
        testWhCfg,
        livePkCfg,
        liveSkCfg,
        liveWhCfg,
      ] = await Promise.all([
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.stripeEnabled),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.stripeMode),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.stripeTestPublishableKey),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.stripeTestSecretKey),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.stripeTestWebhookSecret),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.stripeLivePublishableKey),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.stripeLiveSecretKey),
        getGen3AdminConfigEntry(PAYMENT_CONFIG_KEYS.stripeLiveWebhookSecret),
      ]);
      const nextEnabled = storedConfigValue(enabledCfg.data);
      const nextModeRaw = storedConfigValue(modeCfg.data);
      const nextMode = nextModeRaw || "test";
      setLoadedEnabled(nextEnabled);
      setLoadedMode(nextModeRaw);
      setEnabled(nextEnabled === "true");
      setMode(validatePaymentMode(nextMode) ? nextMode : "test");
      const nextTestPk = storedConfigValue(testPkCfg.data);
      const nextLivePk = storedConfigValue(livePkCfg.data);
      setTestPk(nextTestPk ?? "");
      setLivePk(nextLivePk ?? "");
      setLoadedTestPk(nextTestPk);
      setLoadedLivePk(nextLivePk);
      setTestSkConfigured(Boolean(testSkCfg.data?.value?.trim()));
      setTestWhConfigured(Boolean(testWhCfg.data?.value?.trim()));
      setLiveSkConfigured(Boolean(liveSkCfg.data?.value?.trim()));
      setLiveWhConfigured(Boolean(liveWhCfg.data?.value?.trim()));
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
      throw new Error(t("system.stripePayment.notReadyYet"));
    }

    const activePk = mode === "test" ? testPk : livePk;
    const activeSkConfigured =
      mode === "test" ? testSkConfigured : liveSkConfigured;

    const prefixChecks: Array<[PaymentMode, string]> = [
      ["test", testPk],
      ["live", livePk],
    ];
    for (const [checkMode, pk] of prefixChecks) {
      if (!validateStripePublishableKey(checkMode, pk)) {
        throw new Error(
          t("system.stripePayment.invalidPublishableKey", {
            prefix: stripePublishablePrefix(checkMode),
          }),
        );
      }
    }

    if (enabled) {
      const hasPk = Boolean(activePk.trim());
      const hasSk = activeSkConfigured;
      if (!hasPk || !hasSk) {
        throw new Error(
          mode === "live"
            ? t("system.stripePayment.liveKeysRequired")
            : t("system.stripePayment.keysRequired"),
        );
      }
    }
  }, [
    enabled,
    livePk,
    liveSkConfigured,
    loading,
    mode,
    t,
    testPk,
    testSkConfigured,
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
            key: PAYMENT_CONFIG_KEYS.stripeEnabled,
            value: enabledValue,
            description: t("system.stripePayment.configKeys.enabled"),
            category: "payment",
          });
        }
        if (shouldWriteSystemConfig(loadedMode, mode, "test")) {
          writes.push({
            key: PAYMENT_CONFIG_KEYS.stripeMode,
            value: mode,
            description: t("system.stripePayment.configKeys.mode"),
            category: "payment",
          });
        }
        if (shouldWriteSystemConfig(loadedTestPk, testPk.trim(), "")) {
          writes.push({
            key: PAYMENT_CONFIG_KEYS.stripeTestPublishableKey,
            value: testPk.trim(),
            description: t("system.stripePayment.configKeys.testPk"),
            category: "payment",
          });
        }
        if (shouldWriteSystemConfig(loadedLivePk, livePk.trim(), "")) {
          writes.push({
            key: PAYMENT_CONFIG_KEYS.stripeLivePublishableKey,
            value: livePk.trim(),
            description: t("system.stripePayment.configKeys.livePk"),
            category: "payment",
          });
        }
        if (writes.length) await upsertSystemConfigsSequential(writes);
        setLoadedEnabled(enabledValue);
        setLoadedMode(mode);
        setLoadedTestPk(testPk.trim());
        setLoadedLivePk(livePk.trim());
      },
    }),
    [
      assertReadyToSave,
      enabled,
      livePk,
      load,
      loadedEnabled,
      loadedLivePk,
      loadedMode,
      loadedTestPk,
      mode,
      t,
      testPk,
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
            {t("system.stripePayment.title")}
          </Typography>
          <Alert severity="info">{t("system.stripePayment.intro")}</Alert>
        </>
      ) : null}
      <TextField
        label={t("system.stripePayment.webhookUrl")}
        value={webhookUrl}
        slotProps={{ input: { readOnly: true } }}
        helperText={t("system.stripePayment.webhookHint")}
        fullWidth
        size="small"
      />
      <FormControlLabel
        control={
          <Switch
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
        }
        label={t("system.stripePayment.enable")}
      />
      <FormControl size="small" sx={{ maxWidth: 240 }}>
        <InputLabel>{t("system.stripePayment.mode")}</InputLabel>
        <Select
          label={t("system.stripePayment.mode")}
          value={mode}
          onChange={(e) => setMode(e.target.value as PaymentMode)}
        >
          <MenuItem value="test">{t("system.stripePayment.modeTest")}</MenuItem>
          <MenuItem value="live">{t("system.stripePayment.modeLive")}</MenuItem>
        </Select>
      </FormControl>
      <Typography variant="subtitle2">
        {t("system.stripePayment.testKeys")}
      </Typography>
      <TextField
        label={t("system.stripePayment.publishableKey")}
        value={testPk}
        onChange={(e) => setTestPk(e.target.value)}
        size="small"
        fullWidth
      />
      <Typography variant="body2" color="text.secondary">
        {t("system.stripePayment.secretKey")}:{" "}
        {testSkConfigured
          ? t("system.stripePayment.secretConfigured")
          : t("system.stripePayment.secretMissing")}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t("system.stripePayment.webhookSecret")}:{" "}
        {testWhConfigured
          ? t("system.stripePayment.secretConfigured")
          : t("system.stripePayment.secretMissing")}
      </Typography>
      <Typography variant="subtitle2">
        {t("system.stripePayment.liveKeys")}
      </Typography>
      <TextField
        label={t("system.stripePayment.publishableKey")}
        value={livePk}
        onChange={(e) => setLivePk(e.target.value)}
        size="small"
        fullWidth
      />
      <Typography variant="body2" color="text.secondary">
        {t("system.stripePayment.secretKey")}:{" "}
        {liveSkConfigured
          ? t("system.stripePayment.secretConfigured")
          : t("system.stripePayment.secretMissing")}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {t("system.stripePayment.webhookSecret")}:{" "}
        {liveWhConfigured
          ? t("system.stripePayment.secretConfigured")
          : t("system.stripePayment.secretMissing")}
      </Typography>
      <Alert severity="success">{t("system.stripePayment.testCardHint")}</Alert>
    </Box>
  );
});

export default StripePaymentSettingsPanel;
