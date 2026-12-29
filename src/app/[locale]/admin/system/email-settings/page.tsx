"use client";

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
  TextField,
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
import {
  SITE_CONFIG_KEYS,
  getDefaultSiteSettings,
  mergeSiteSettingsFromConfig,
  mergeSmtpSettingsFromConfig,
} from "@/config/siteSettings";
import {
  DEFAULT_ORDER_EMAIL_STATUSES,
  EMAIL_MODULE_CONFIG_KEYS,
  ORDER_EMAIL_STATUS_OPTIONS,
  orderMailIssue,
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
  emailFromName: string;
  emailFromAddress: string;
  smtpHost: string;
  smtpPort: string;
  smtpUsername: string;
  imapEnabled: boolean;
  imapHost: string;
  imapPort: string;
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

  const defaults = getDefaultSiteSettings();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [emailFromName, setEmailFromName] = useState(defaults.emailFromName);
  const [emailFromAddress, setEmailFromAddress] = useState(
    defaults.emailFromAddress,
  );
  const [smtpHost, setSmtpHost] = useState("");
  const [smtpPort, setSmtpPort] = useState("465");
  const [smtpUsername, setSmtpUsername] = useState("");
  const [smtpPasswordConfigured, setSmtpPasswordConfigured] = useState(false);
  const [imapEnabled, setImapEnabled] = useState(false);
  const [imapHost, setImapHost] = useState("");
  const [imapPort, setImapPort] = useState("993");
  const [orderStatusEmailEnabled, setOrderStatusEmailEnabled] = useState(false);
  const [orderEmailStatuses, setOrderEmailStatuses] = useState<string[]>([
    ...DEFAULT_ORDER_EMAIL_STATUSES,
  ]);
  const snapshotRef = useRef<EmailSettingsSnapshot | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { values, passwordConfigured } = await getGen3EmailSettings();

      const settings = mergeSiteSettingsFromConfig(values);
      const smtp = mergeSmtpSettingsFromConfig(values);
      const nextFromName = settings.emailFromName;
      const nextFromAddress = settings.emailFromAddress;
      const nextHost = smtp.host;
      const nextPort = smtp.port;
      const nextUser = smtp.username;
      const nextImapEnabled = parseEmailFlag(
        values[EMAIL_MODULE_CONFIG_KEYS.imapEnabled],
        false,
      );
      const nextImapHost =
        values[EMAIL_MODULE_CONFIG_KEYS.imapHost]?.trim() || "";
      const nextImapPort =
        values[EMAIL_MODULE_CONFIG_KEYS.imapPort]?.trim() || "993";
      const nextOrderEnabled = parseEmailFlag(
        values[EMAIL_MODULE_CONFIG_KEYS.orderStatusEnabled],
      );
      const nextOrderStatuses = parseOrderEmailStatuses(
        values[EMAIL_MODULE_CONFIG_KEYS.orderStatusStatuses],
      );

      setEmailFromName(nextFromName);
      setEmailFromAddress(nextFromAddress);
      setSmtpHost(nextHost);
      setSmtpPort(nextPort);
      setSmtpUsername(nextUser);
      setSmtpPasswordConfigured(passwordConfigured);
      setImapEnabled(nextImapEnabled);
      setImapHost(nextImapHost);
      setImapPort(nextImapPort);
      setOrderStatusEmailEnabled(nextOrderEnabled);
      setOrderEmailStatuses(nextOrderStatuses);
      snapshotRef.current = {
        emailFromName: nextFromName,
        emailFromAddress: nextFromAddress,
        smtpHost: nextHost,
        smtpPort: nextPort,
        smtpUsername: nextUser,
        imapEnabled: nextImapEnabled,
        imapHost: nextImapHost,
        imapPort: nextImapPort,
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
    ? orderMailIssue({
        smtpHost,
        smtpPort,
        smtpUsername,
        emailFromAddress,
        passwordConfigured: smtpPasswordConfigured,
        statuses: orderEmailStatuses,
      })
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
        emailFromName: emailFromName.trim(),
        emailFromAddress: emailFromAddress.trim(),
        smtpHost: smtpHost.trim(),
        smtpPort: smtpPort.trim() || "465",
        smtpUsername: smtpUsername.trim(),
        imapEnabled,
        imapHost: imapHost.trim(),
        imapPort: imapPort.trim() || "993",
        orderStatusEmailEnabled,
        orderEmailStatuses: statusesSnapshot(orderEmailStatuses),
      };
      const tasks: UpsertSystemConfigInput[] = [];

      pushIfChanged(tasks, next.emailFromName !== prev?.emailFromName, {
        key: SITE_CONFIG_KEYS.emailFromName,
        value: next.emailFromName,
        description: "Transactional email from name",
        category: "email",
      });
      pushIfChanged(tasks, next.emailFromAddress !== prev?.emailFromAddress, {
        key: SITE_CONFIG_KEYS.emailFromAddress,
        value: next.emailFromAddress,
        description: "Transactional email from address",
        category: "email",
      });
      pushIfChanged(tasks, next.smtpHost !== prev?.smtpHost, {
        key: SITE_CONFIG_KEYS.smtpHost,
        value: next.smtpHost,
        description: "SMTP host",
        category: "email",
      });
      pushIfChanged(tasks, next.smtpPort !== prev?.smtpPort, {
        key: SITE_CONFIG_KEYS.smtpPort,
        value: next.smtpPort,
        description: "SMTP port",
        category: "email",
      });
      pushIfChanged(tasks, next.smtpUsername !== prev?.smtpUsername, {
        key: SITE_CONFIG_KEYS.smtpUsername,
        value: next.smtpUsername,
        description: "SMTP username",
        category: "email",
      });
      pushIfChanged(tasks, next.imapEnabled !== prev?.imapEnabled, {
        key: EMAIL_MODULE_CONFIG_KEYS.imapEnabled,
        value: next.imapEnabled ? "true" : "false",
        description: "Enable IMAP inbox sync",
        category: "email",
      });
      pushIfChanged(tasks, next.imapHost !== prev?.imapHost, {
        key: EMAIL_MODULE_CONFIG_KEYS.imapHost,
        value: next.imapHost,
        description: "IMAP host",
        category: "email",
      });
      pushIfChanged(tasks, next.imapPort !== prev?.imapPort, {
        key: EMAIL_MODULE_CONFIG_KEYS.imapPort,
        value: next.imapPort,
        description: "IMAP port",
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
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      ) : null}

      {loading ? (
        <AdminLoading variant="section" />
      ) : (
        <>
          <SettingsSection
            title={t("system.version.emailDisplay")}
            hint={t("system.version.emailDisplayHint")}
          >
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <TextField
                label={t("system.version.fromName")}
                value={emailFromName}
                onChange={(e) => setEmailFromName(e.target.value)}
                fullWidth
              />
              <TextField
                label={t("system.version.fromEmail")}
                value={emailFromAddress}
                onChange={(e) => setEmailFromAddress(e.target.value)}
                fullWidth
                placeholder="info@example.com"
              />
            </Box>
          </SettingsSection>

          <SettingsSection title={t("system.version.smtpServer")}>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <TextField
                label={t("system.version.smtpHost")}
                value={smtpHost}
                onChange={(e) => setSmtpHost(e.target.value)}
                fullWidth
                placeholder="mail.example.com"
              />
              <TextField
                label={t("system.version.smtpPort")}
                value={smtpPort}
                onChange={(e) => setSmtpPort(e.target.value)}
                fullWidth
                placeholder="465"
                helperText={t("system.version.smtpPortHelper")}
              />
              <TextField
                label={t("system.version.smtpUser")}
                value={smtpUsername}
                onChange={(e) => setSmtpUsername(e.target.value)}
                fullWidth
              />
              <Typography variant="body2" color="text.secondary">
                {t("system.version.smtpPassword")}:{" "}
                {smtpPasswordConfigured
                  ? t("system.version.smtpPasswordConfigured")
                  : t("system.emailSettings.smtpPasswordMissing")}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {t("system.emailSettings.smtpPasswordHint")}
              </Typography>
              <Typography variant="body2">
                {t("system.version.smtpHint")}
              </Typography>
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
              <TextField
                label={t("system.version.imapHost")}
                value={imapHost}
                onChange={(e) => setImapHost(e.target.value)}
                fullWidth
                placeholder="mail.privateemail.com"
                disabled={!imapEnabled}
              />
              <TextField
                label={t("system.version.imapPort")}
                value={imapPort}
                onChange={(e) => setImapPort(e.target.value)}
                fullWidth
                placeholder="993"
                disabled={!imapEnabled}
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
        </>
      )}
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
