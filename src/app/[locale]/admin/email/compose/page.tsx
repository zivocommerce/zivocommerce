"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { v4 as uuidv4 } from "uuid";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import { adminHref } from "@/lib/admin/adminPaths";

import { useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Box,
  Button,
  FormControlLabel,
  Paper,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import { UserEmailLookup } from "@/components/admin/AdminUserEmailLookup";
import {
  lookupGen3NotificationRecipient,
  type NotificationRecipient,
} from "@/lib/notification/gen3AdminNotifications";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";
import { classifyEmailIssue } from "@/lib/admin/emailUiMessage";
import { useEmailSetupReady } from "@/components/admin/email/EmailSetupContext";

const lookupEmail = (email: string) =>
  lookupGen3NotificationRecipient({ email_address: email });

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function isSmtpAuthError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    message.includes("535") ||
    lower.includes("invalid login") ||
    lower.includes("authentication failed")
  );
}

function formatSendError(
  raw: string,
  copy: { notConfigured: string; smtpAuthHint: string; fallback: string },
): string {
  const issue = classifyEmailIssue(raw);
  if (issue === "notConfigured") return copy.notConfigured;
  if (issue === "auth" || isSmtpAuthError(raw)) return copy.smtpAuthHint;
  return copy.fallback;
}

export default function ComposeEmailPage() {
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;

  const [selectedUser, setSelectedUser] =
    useState<NotificationRecipient | null>(null);
  const [toEmail, setToEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [wrapTemplate, setWrapTemplate] = useState(true);
  const draftRequest = useRef<{ key: string; id: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();
  const mailReady = useEmailSetupReady();

  const handleSubmit = async () => {
    const email = toEmail.trim();
    const missing: string[] = [];
    if (!email) missing.push(t("email.toEmail"));
    if (!subject.trim()) missing.push(t("email.subject"));
    if (!body.trim()) missing.push(t("email.body"));
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }
    if (!EMAIL_RE.test(email)) {
      setError(t("email.invalidEmail"));
      return;
    }
    if (mailReady === false) {
      setError(t("email.notConfigured"));
      return;
    }

    setSubmitting(true);
    startNavigationProgress({ hold: true });
    setError("");
    setResult("");
    try {
      const draft = {
        toEmail: email,
        subject: subject.trim(),
        bodyText: body.trim(),
        wrapTemplate,
      };
      const key = JSON.stringify(draft);
      if (draftRequest.current?.key !== key)
        draftRequest.current = { key, id: uuidv4() };

      const response = await fetch("/api/admin/email/send", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({ ...draft, id: draftRequest.current.id }),
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        if (response.status === 422) draftRequest.current = null;
        throw new Error(result.message || t("email.sendFailed"));
      }
      draftRequest.current = null;
      setResult(t("email.sendSuccess"));
      setSubject("");
      setBody("");
    } catch (err) {
      setError(
        formatSendError(err instanceof Error ? err.message : String(err), {
          notConfigured: t("email.notConfigured"),
          smtpAuthHint: t("email.smtpAuthHint"),
          fallback: t("email.sendFailed"),
        }),
      );
    } finally {
      setSubmitting(false);
      completeNavigationProgress();
    }
  };

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {t("email.composeIntro")}
      </Typography>

      <Paper sx={{ p: 2, display: "flex", flexDirection: "column", gap: 2 }}>
        <TextField
          label={t("email.toEmail")}
          value={toEmail}
          onChange={(e) => setToEmail(e.target.value)}
          helperText={t("email.toEmailHelper")}
          required
          type="email"
          autoComplete="email"
        />
        <UserEmailLookup
          lookup={lookupEmail}
          value={selectedUser}
          onChange={(user) => {
            setSelectedUser(user);
            if (user?.email) setToEmail(user.email);
          }}
          label={t("email.recipientUserOptional")}
          helperText={t("email.recipientUserHelper")}
        />
        <TextField
          label={t("email.subject")}
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          required
        />
        <TextField
          label={t("email.body")}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          multiline
          minRows={8}
          required
        />
        <FormControlLabel
          control={
            <Switch
              checked={wrapTemplate}
              onChange={(e) => setWrapTemplate(e.target.checked)}
            />
          }
          label={t("email.wrapTemplate")}
        />
        {error && (
          <AdminErrorDialog message={error} onClose={() => setError("")} />
        )}
        {missingFieldsDialog}
        <AdminSuccessDialog
          open={Boolean(result)}
          message={result}
          onConfirm={() => setResult("")}
        />
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting ? t("email.sending") : t("email.send")}
          </Button>
          <Button
            variant="outlined"
            onClick={() =>
              router.push(adminHref(locale, "/admin/email/outbox"))
            }
          >
            {t("common.cancel")}
          </Button>
        </Box>
      </Paper>
    </Box>
  );
}
