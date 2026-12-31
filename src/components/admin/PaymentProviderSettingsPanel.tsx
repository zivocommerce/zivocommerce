"use client";
import { useAdminError } from "@/components/admin/AdminErrorProvider";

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
import { useTranslations } from "next-intl";
import AdminLoading from "@/components/admin/AdminLoading";
import names from "@/config/secretNames.json";
import { SecretStatus } from "./SecretStatus";
import {
  getGen3AdminConfig,
  saveGen3ConfigEntries,
} from "@/lib/admin/gen3AdminConfig";
import { RUNTIME_SECRET_CONFIG_KEYS as credentials } from "@/lib/config/runtimeSecretFlags";
import {
  PAYMENT_CONFIG_KEYS,
  type PaymentMode,
} from "@/config/paymentProviders";

const providers = {
  stripe: {
    enabled: PAYMENT_CONFIG_KEYS.stripeEnabled,
    mode: PAYMENT_CONFIG_KEYS.stripeMode,
    test: [
      "stripeTestPublishableKey",
      "stripeTestSecretKey",
      "stripeTestWebhookSecret",
    ],
    live: [
      "stripeLivePublishableKey",
      "stripeLiveSecretKey",
      "stripeLiveWebhookSecret",
    ],
  },
  paypal: {
    enabled: PAYMENT_CONFIG_KEYS.paypalEnabled,
    mode: PAYMENT_CONFIG_KEYS.paypalMode,
    test: [
      "paypalTestClientId",
      "paypalTestClientSecret",
      "paypalTestWebhookId",
    ],
    live: [
      "paypalLiveClientId",
      "paypalLiveClientSecret",
      "paypalLiveWebhookId",
    ],
  },
} as const;

export type PaymentProviderHandle = {
  save: () => Promise<void>;
  reload: () => Promise<void>;
  validationError: () => string | null;
};

type Props = {
  provider: keyof typeof providers;
  webhookUrl: string;
  onReadyChange: (ready: boolean) => void;
};

export default forwardRef<PaymentProviderHandle, Props>(
  function PaymentProviderSettingsPanel(
    { provider, webhookUrl, onReadyChange },
    ref,
  ) {
    const t = useTranslations("admin");
    const report = useAdminError();
    const failedText = t("system.credentials.failed");
    const keys = providers[provider];
    const prefix = `system.${provider}Payment`;
    const [saved, setSaved] = useState<{
      enabled: boolean;
      mode: PaymentMode;
      secrets: Record<string, boolean>;
    }>();
    const [enabled, setEnabled] = useState(false);
    const [mode, setMode] = useState<PaymentMode>("test");
    const [failed, setFailed] = useState(false);
    const load = useCallback(async () => {
      onReadyChange(false);
      setFailed(false);
      try {
        const { values, secrets } = await getGen3AdminConfig([
          keys.enabled,
          keys.mode,
          ...[...keys.test, ...keys.live].map((k) => credentials[k]),
        ]);
        const enabled = values[keys.enabled] === "true";
        const mode = values[keys.mode] === "live" ? "live" : "test";
        setSaved({ enabled, mode, secrets });
        setEnabled(enabled);
        setMode(mode);
        onReadyChange(true);
      } catch {
        setFailed(true);
        report(failedText);
      }
    }, [keys, onReadyChange, report, failedText]);
    useEffect(() => {
      void load();
    }, [load]);
    useImperativeHandle(ref, () => {
      const validationError = () => {
        if (!saved || failed) return t("system.paymentSettings.notReadyYet");
        if (!enabled) return null;
        const [publicKey, privateKey] = keys[mode];
        const missing = [publicKey, privateKey].filter(
          (key) => !saved.secrets[credentials[key]],
        );
        if (!missing.length) return null;
        return t("system.paymentSettings.missingCredentials", {
          provider: provider === "stripe" ? "Stripe" : "PayPal",
          mode: t(`${prefix}.${mode === "live" ? "modeLive" : "modeTest"}`),
          names: missing.map((key) => names[key]).join(", "),
        });
      };
      return {
        reload: load,
        validationError,
        save: async () => {
          const issue = validationError();
          if (issue) throw new Error(issue);
          if (!saved) return;
          const changes = [];
          if (enabled !== saved.enabled)
            changes.push({ key: keys.enabled, value: String(enabled) });
          if (mode !== saved.mode)
            changes.push({ key: keys.mode, value: mode });
          await saveGen3ConfigEntries(changes);
          setSaved({ ...saved, enabled, mode });
        },
      };
    }, [saved, enabled, mode, keys, failed, load, t, prefix, provider]);
    if (failed) return <Typography role="status">{failedText}</Typography>;
    if (!saved) return <AdminLoading variant="section" />;
    return (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <TextField
          label={t(`${prefix}.webhookUrl`)}
          value={webhookUrl}
          slotProps={{ input: { readOnly: true } }}
          helperText={t(`${prefix}.webhookHint`)}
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
          label={t(`${prefix}.enable`)}
        />
        <FormControl size="small" sx={{ maxWidth: 240 }}>
          <InputLabel>{t(`${prefix}.mode`)}</InputLabel>
          <Select
            label={t(`${prefix}.mode`)}
            value={mode}
            onChange={(e) => setMode(e.target.value as PaymentMode)}
          >
            <MenuItem value="test">{t(`${prefix}.modeTest`)}</MenuItem>
            <MenuItem value="live">{t(`${prefix}.modeLive`)}</MenuItem>
          </Select>
        </FormControl>
        {(["test", "live"] as const).map((m) => (
          <Box key={m} sx={{ display: "grid", gap: 1 }}>
            <Typography variant="subtitle2">
              {t(
                `${prefix}.${m === "live" ? "liveKeys" : provider === "stripe" ? "testKeys" : "sandboxKeys"}`,
              )}
            </Typography>
            {keys[m].map((k) => (
              <SecretStatus
                key={k}
                name={k}
                configured={!!saved.secrets[credentials[k]]}
              />
            ))}
          </Box>
        ))}
        {mode === "test" && (
          <Alert severity="info">
            {t(
              provider === "stripe"
                ? "system.stripePayment.testCardHint"
                : "system.paypalPayment.sandboxHint",
            )}
          </Alert>
        )}
      </Box>
    );
  },
);
