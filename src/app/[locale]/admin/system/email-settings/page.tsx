"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  Switch,
  Typography,
} from "@mui/material";
import AdminPage from "@/components/admin/AdminPage";
import AdminFormSection from "@/components/admin/AdminFormSection";
import AdminFormActions from "@/components/admin/AdminFormActions";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import AdminLink from "@/components/admin/AdminLink";
import {
  getGen3EmailSettings,
  saveGen3EmailSettings,
} from "@/lib/admin/gen3EmailSettings";
import type { UpsertSystemConfigInput } from "@/lib/admin/upsertSystemConfig";
import type { EmailSettings } from "@/lib/admin/gen3EmailSettings";
import { SecretHelp, SecretStatus } from "@/components/admin/SecretStatus";
import {
  DEFAULT_ORDER_EMAIL_STATUSES,
  EMAIL_MODULE_CONFIG_KEYS,
  ORDER_EMAIL_STATUS_OPTIONS,
  parseEmailFlag,
  parseOrderEmailStatuses,
} from "@/config/emailModule";
import { getOrderStatusLabel, type OrderStatus } from "@/config/orderStatus";
import {
  type AdminUiLang,
  adminUiLangToOrderStatusLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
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
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <AdminFormSection title={title} titleHint={hint}>
      {children}
    </AdminFormSection>
  );
}

type EmailSettingsSnapshot = {
  imapEnabled: boolean;
  orderStatusEmailEnabled: boolean;
  orderEmailStatuses: string;
};

function statusesSnapshot(statuses: string[]): string {
  return JSON.stringify([...statuses].sort());
}

function pushIfChanged(
  tasks: UpsertSystemConfigInput[],
  changed: boolean,
  item: UpsertSystemConfigInput,
) {
  if (changed) tasks.push(item);
}

export default function EmailSettingsPage() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const orderStatusLang = adminUiLangToOrderStatusLang(adminLang);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [mail, setMail] = useState<EmailSettings>();
  const [imapEnabled, setImapEnabled] = useState(false);
  const [orderStatusEmailEnabled, setOrderStatusEmailEnabled] = useState(false);
  const [orderEmailStatuses, setOrderEmailStatuses] = useState<string[]>([
    ...DEFAULT_ORDER_EMAIL_STATUSES,
  ]);
  const snapshotRef = useRef<EmailSettingsSnapshot | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const settings = await getGen3EmailSettings();
      setMail(settings);
      const { values } = settings;
      const nextImapEnabled = parseEmailFlag(
        values[EMAIL_MODULE_CONFIG_KEYS.imapEnabled],
        false,
      );
      const nextOrderEnabled = parseEmailFlag(
        values[EMAIL_MODULE_CONFIG_KEYS.orderStatusEnabled],
      );
      const nextOrderStatuses = parseOrderEmailStatuses(
        values[EMAIL_MODULE_CONFIG_KEYS.orderStatusStatuses],
      );

      setImapEnabled(nextImapEnabled);
      setOrderStatusEmailEnabled(nextOrderEnabled);
      setOrderEmailStatuses(nextOrderStatuses);
      snapshotRef.current = {
        imapEnabled: nextImapEnabled,
        orderStatusEmailEnabled: nextOrderEnabled,
        orderEmailStatuses: statusesSnapshot(nextOrderStatuses),
      };
    } catch (err) {
      console.error(err);
      setError(t("system.emailSettings.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void load();
  }, [load]);

  const issue = orderStatusEmailEnabled
    ? (mail?.issue ?? (orderEmailStatuses.length ? null : "statusRequired"))
    : null;

  const handleSave = async () => {
    if (issue) return;
    setSaving(true);
    startNavigationProgress({ hold: true });
    setMessage("");
    setError("");
    try {
      const prev = snapshotRef.current;
      const next: EmailSettingsSnapshot = {
        imapEnabled,
        orderStatusEmailEnabled,
        orderEmailStatuses: statusesSnapshot(orderEmailStatuses),
      };
      const tasks: UpsertSystemConfigInput[] = [];

      pushIfChanged(tasks, next.imapEnabled !== prev?.imapEnabled, {
        key: EMAIL_MODULE_CONFIG_KEYS.imapEnabled,
        value: next.imapEnabled ? "true" : "false",
        description: "Enable IMAP inbox sync",
        category: "email",
      });
      pushIfChanged(
        tasks,
        next.orderStatusEmailEnabled !== prev?.orderStatusEmailEnabled,
        {
          key: EMAIL_MODULE_CONFIG_KEYS.orderStatusEnabled,
          value: next.orderStatusEmailEnabled ? "true" : "false",
          description: "Enable order status transactional emails",
          category: "email",
        },
      );
      pushIfChanged(
        tasks,
        next.orderEmailStatuses !== prev?.orderEmailStatuses,
        {
          key: EMAIL_MODULE_CONFIG_KEYS.orderStatusStatuses,
          value: JSON.stringify(orderEmailStatuses),
          description: "Order statuses that trigger email",
          category: "email",
        },
      );

      if (tasks.length === 0) {
        setMessage(t("system.emailSettings.noChanges"));
        return;
      }

      await saveGen3EmailSettings(tasks);
      snapshotRef.current = next;
      setMessage(t("system.emailSettings.saveSuccess"));
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : t("system.emailSettings.saveFailed"),
      );
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="md">
      <AdminPageHeader
        title={t("system.emailSettings.title")}
        subtitle={t("system.emailSettings.intro")}
      />

      <Alert severity="info" sx={{ mb: 2 }}>
        {t("system.emailSettings.authNotice")}
      </Alert>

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
          <SettingsSection title={t("system.version.smtpServer")}>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <SecretHelp />
              {(
                [
                  "smtpHost",
                  "smtpPort",
                  "smtpUsername",
                  "smtpPassword",
                  "emailFromAddress",
                  "emailFromName",
                ] as const
              ).map((name) => (
                <SecretStatus
                  key={name}
                  name={name}
                  configured={!!mail?.flags[name]}
                  optional={[
                    "smtpPort",
                    "emailFromAddress",
                    "emailFromName",
                  ].includes(name)}
                />
              ))}
              <Button
                component={AdminLink}
                href="/admin/email/compose"
                variant="outlined"
                sx={{ alignSelf: "flex-start" }}
              >
                {t("system.emailSettings.testEmail")}
              </Button>
            </Box>
          </SettingsSection>

          <SettingsSection
            title={t("system.version.imapInbox")}
            hint={t("system.version.imapHint")}
          >
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <FormControlLabel
                control={
                  <Switch
                    checked={imapEnabled}
                    onChange={(e) => setImapEnabled(e.target.checked)}
                  />
                }
                label={t("system.version.imapEnabled")}
              />
              <SecretStatus
                name="imapHost"
                configured={!!mail?.flags.imapHost}
              />
              <SecretStatus
                name="imapPort"
                optional
                configured={!!mail?.flags.imapPort}
              />
            </Box>
          </SettingsSection>

          <SettingsSection title={t("system.version.orderStatusEmail")}>
            <Typography variant="body2" sx={{ mb: 1 }}>
              {t("system.version.orderStatusEmailHint")}
            </Typography>
            <FormControlLabel
              control={
                <Switch
                  checked={orderStatusEmailEnabled}
                  onChange={(e) => setOrderStatusEmailEnabled(e.target.checked)}
                />
              }
              label={t("system.version.orderStatusEmailEnabled")}
              sx={{ mb: 1 }}
            />
            <Typography variant="subtitle2" sx={{ mb: 1 }}>
              {t("system.version.orderStatusEmailStatuses")}
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
              {ORDER_EMAIL_STATUS_OPTIONS.map((status) => (
                <FormControlLabel
                  key={status}
                  control={
                    <Checkbox
                      checked={orderEmailStatuses.includes(status)}
                      disabled={!orderStatusEmailEnabled}
                      onChange={(e) => {
                        setOrderEmailStatuses((prev) =>
                          e.target.checked
                            ? [...new Set([...prev, status])]
                            : prev.filter((item) => item !== status),
                        );
                      }}
                    />
                  }
                  label={getOrderStatusLabel(
                    status as OrderStatus,
                    orderStatusLang,
                  )}
                />
              ))}
            </Box>
          </SettingsSection>

          {issue && (
            <Alert severity="warning" sx={{ mt: 2 }}>
              {t(`system.emailSettings.${issue}`)}
            </Alert>
          )}
          <AdminFormActions>
            <Button
              variant="contained"
              onClick={() => void handleSave()}
              disabled={saving || Boolean(issue)}
            >
              {saving ? t("common.saving") : t("system.emailSettings.saveAll")}
            </Button>
            <Button
              variant="outlined"
              onClick={() => void load()}
              disabled={saving}
            >
              {t("system.emailSettings.reload")}
            </Button>
            <Typography variant="caption" color="text.secondary">
              {t("system.emailSettings.saveHint")}
            </Typography>
          </AdminFormActions>
        </div>
      )}
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
