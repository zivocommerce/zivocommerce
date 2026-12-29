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
  FormControlLabel,
  Switch,
  Typography,
} from "@mui/material";
import AdminLoading from "@/components/admin/AdminLoading";
import { getGen3AdminConfigEntry } from "@/lib/admin/gen3AdminConfig";
import { upsertSystemConfig } from "@/lib/admin/upsertSystemConfig";
import {
  shouldWriteSystemConfig,
  storedConfigValue,
} from "@/lib/admin/systemConfigWrite";
import { PAYMENT_CONFIG_KEYS } from "@/config/paymentProviders";

export type MockPaymentSettingsHandle = {
  save: () => Promise<void>;
  reload: () => Promise<void>;
  assertReadyToSave: () => void;
};

type Props = {
  embedded?: boolean;
  onReadyChange?: (ready: boolean) => void;
};

const MockPaymentSettingsPanel = forwardRef<MockPaymentSettingsHandle, Props>(
  function MockPaymentSettingsPanel({ embedded = false, onReadyChange }, ref) {
    const t = useTranslations("admin");
    const [loading, setLoading] = useState(true);
    const [enabled, setEnabled] = useState(false);
    const [loadedEnabled, setLoadedEnabled] = useState<string | null>(null);

    const load = useCallback(async () => {
      setLoading(true);
      try {
        const cfg = await getGen3AdminConfigEntry(
          PAYMENT_CONFIG_KEYS.mockEnabled,
        );
        const stored = storedConfigValue(cfg.data);
        setLoadedEnabled(stored);
        setEnabled(stored === "true");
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

    useImperativeHandle(
      ref,
      () => ({
        reload: load,
        assertReadyToSave: () => {
          if (loading) {
            throw new Error(t("system.mockPayment.notReadyYet"));
          }
        },
        save: async () => {
          const next = enabled ? "true" : "false";
          if (!shouldWriteSystemConfig(loadedEnabled, next, "false")) return;
          await upsertSystemConfig({
            key: PAYMENT_CONFIG_KEYS.mockEnabled,
            value: next,
            description: t("system.mockPayment.configKeys.enabled"),
            category: "payment",
          });
          setLoadedEnabled(next);
        },
      }),
      [enabled, load, loadedEnabled, loading, t],
    );

    if (loading) {
      return <AdminLoading variant="section" />;
    }

    return (
      <Box>
        {!embedded ? (
          <>
            <Typography variant="h6" sx={{ mb: 1 }}>
              {t("system.mockPayment.title")}
            </Typography>
            <Alert severity="warning" sx={{ mb: 2 }}>
              {t("system.mockPayment.intro")}
            </Alert>
          </>
        ) : null}
        <FormControlLabel
          control={
            <Switch
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
            />
          }
          label={t("system.mockPayment.enable")}
        />
      </Box>
    );
  },
);

export default MockPaymentSettingsPanel;
