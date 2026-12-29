"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Alert, Button, Typography } from "@mui/material";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminFormActions from "@/components/admin/AdminFormActions";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import MockPaymentSettingsPanel, {
  type MockPaymentSettingsHandle,
} from "@/components/admin/MockPaymentSettingsPanel";
import StripePaymentSettingsPanel, {
  type StripePaymentSettingsHandle,
} from "@/components/admin/StripePaymentSettingsPanel";
import PayPalPaymentSettingsPanel, {
  type PayPalPaymentSettingsHandle,
} from "@/components/admin/PayPalPaymentSettingsPanel";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import {
  buildStripeWebhookUrl,
  resolvePaymentWebhookOrigin,
} from "@/lib/payment/stripeWebhookUrl";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

function SettingsSection({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <AdminFormSection title={title} titleHint={hint}>
      {children}
    </AdminFormSection>
  );
}

export default function PaymentSettingsPage() {
  const t = useTranslations("admin");
  const mockSettingsRef = useRef<MockPaymentSettingsHandle>(null);
  const stripeSettingsRef = useRef<StripePaymentSettingsHandle>(null);
  const paypalSettingsRef = useRef<PayPalPaymentSettingsHandle>(null);

  const siteSettings = useSiteSettings();
  const [browserOrigin, setBrowserOrigin] = useState("");
  useEffect(() => {
    setBrowserOrigin(window.location.origin);
  }, []);
  const storeOrigin = resolvePaymentWebhookOrigin(
    siteSettings.url,
    browserOrigin,
  );

  const stripeWebhookUrl = buildStripeWebhookUrl(storeOrigin);

  const [mockReady, setMockReady] = useState(false);
  const [stripeReady, setStripeReady] = useState(false);
  const [paypalReady, setPaypalReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const allReady = mockReady && stripeReady && paypalReady;

  const handleSave = async () => {
    setSaving(true);
    startNavigationProgress({ hold: true });
    setMessage("");
    setError("");
    try {
      const mockSettings = mockSettingsRef.current;
      const stripeSettings = stripeSettingsRef.current;
      const paypalSettings = paypalSettingsRef.current;
      if (!mockSettings || !stripeSettings || !paypalSettings) {
        throw new Error(t("system.paymentSettings.notReadyYet"));
      }
      mockSettings.assertReadyToSave();
      stripeSettings.assertReadyToSave();
      paypalSettings.assertReadyToSave();

      // Sequential saves avoid API burst rate limits (429).
      await mockSettings.save();
      await stripeSettings.save();
      await paypalSettings.save();
      await revalidateStorefront("site");
      setMessage(t("system.paymentSettings.saveSuccess"));
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : t("system.paymentSettings.saveFailed"),
      );
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  const handleReload = async () => {
    setMessage("");
    setError("");
    await Promise.all([
      mockSettingsRef.current?.reload(),
      stripeSettingsRef.current?.reload(),
      paypalSettingsRef.current?.reload(),
    ]);
  };

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader
        title={t("system.paymentSettings.title")}
        subtitle={t("system.paymentSettings.intro")}
      />

      <AdminSuccessDialog
        open={Boolean(message)}
        message={message}
        onConfirm={() => setMessage("")}
      />

      <SettingsSection
        title={t("system.paymentSettings.sections.mock")}
        hint={t("system.paymentSettings.sectionHints.mock")}
      >
        <MockPaymentSettingsPanel
          ref={mockSettingsRef}
          embedded
          onReadyChange={setMockReady}
        />
      </SettingsSection>

      <SettingsSection
        title={t("system.paymentSettings.sections.stripe")}
        hint={t("system.paymentSettings.sectionHints.stripe")}
      >
        <StripePaymentSettingsPanel
          ref={stripeSettingsRef}
          embedded
          onReadyChange={setStripeReady}
          webhookUrl={stripeWebhookUrl}
        />
      </SettingsSection>

      <SettingsSection
        title={t("system.paymentSettings.sections.paypal")}
        hint={t("system.paymentSettings.sectionHints.paypal")}
      >
        <PayPalPaymentSettingsPanel
          ref={paypalSettingsRef}
          embedded
          onReadyChange={setPaypalReady}
        />
      </SettingsSection>

      {error ? (
        <Alert severity="error" sx={{ mt: 2 }}>
          {error}
        </Alert>
      ) : null}
      <AdminFormActions>
        <Button
          variant="contained"
          onClick={() => void handleSave()}
          disabled={saving || !allReady}
        >
          {saving ? t("common.saving") : t("system.paymentSettings.saveAll")}
        </Button>
        <Button
          variant="outlined"
          onClick={() => void handleReload()}
          disabled={saving || !allReady}
        >
          {t("system.paymentSettings.reload")}
        </Button>
        <Typography variant="caption" color="text.secondary">
          {t("system.paymentSettings.saveHint")}
        </Typography>
      </AdminFormActions>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
