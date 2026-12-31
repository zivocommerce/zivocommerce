"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { v4 as uuidv4 } from "uuid";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import { adminHref } from "@/lib/admin/adminPaths";

import { useState, useEffect, useRef } from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import {
  Paper,
  TextField,
  MenuItem,
  Button,
  Box,
  ToggleButton,
  ToggleButtonGroup,
} from "@mui/material";
import { ArrowBack } from "@mui/icons-material";
import { useTranslations } from "next-intl";
import {
  lookupGen3NotificationRecipient,
  sendGen3AdminNotification,
  type NotificationRecipient,
} from "@/lib/notification/gen3AdminNotifications";
import {
  BROADCAST_GROUP_OPTIONS,
  NOTIFICATION_TYPE_OPTIONS,
} from "@/config/notification";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import { UserEmailLookup } from "@/components/admin/AdminUserEmailLookup";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

const lookupRecipientEmail = (email: string) =>
  lookupGen3NotificationRecipient({ email_address: email });

export default function SendNotificationPage() {
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const [mode, setMode] = useState<"SINGLE" | "BROADCAST">("SINGLE");
  const [selectedUser, setSelectedUser] =
    useState<NotificationRecipient | null>(null);
  const [targetGroup, setTargetGroup] = useState("ALL");
  const [type, setType] = useState("SYSTEM");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const sending = useRef(false);
  const lastRequest = useRef<{ payload: string; id: string } | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  useEffect(() => {
    const owner = searchParams.get("owner");
    if (!owner) return;
    let active = true;
    void lookupGen3NotificationRecipient({ user_id: owner })
      .then((match) => {
        if (!active || !match) return;
        setMode("SINGLE");
        setSelectedUser(match);
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, [searchParams]);

  const getNotificationTypeLabel = (value: string) => {
    const key = `support.notificationTypes.${value}` as const;
    return t.has(key) ? t(key) : value;
  };

  const getBroadcastGroupLabel = (value: string) => {
    const key = `support.broadcastGroups.${value}` as const;
    return t.has(key) ? t(key) : value;
  };

  const handleSubmit = async () => {
    if (sending.current) return;
    const missing: string[] = [];
    if (mode === "SINGLE" && !selectedUser?.profileOwner) {
      missing.push(t("support.recipientUser"));
    }
    if (!title.trim()) missing.push(t("common.title"));
    if (!body.trim()) missing.push(t("support.messageBody"));
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }

    sending.current = true;
    setSubmitting(true);
    startNavigationProgress({ hold: true });
    setError(null);
    setResult(null);

    try {
      const input = {
        target_owner:
          mode === "SINGLE" ? (selectedUser?.profileOwner ?? null) : null,
        target_group: mode === "BROADCAST" ? targetGroup : null,
        notification_type: type,
        message_title: title.trim(),
        message_body: body.trim(),
        message_link: linkUrl.trim() || null,
      };
      const payload = JSON.stringify(input);
      if (lastRequest.current?.payload !== payload) {
        lastRequest.current = { payload, id: uuidv4() };
      }
      const sentCount = await sendGen3AdminNotification({
        ...input,
        request_id: lastRequest.current.id,
      });
      lastRequest.current = null;
      if (mode === "SINGLE") {
        setResult(t("support.sentToOne"));
      } else {
        setResult(t("support.sentToMany", { count: sentCount }));
      }
      setTitle("");
      setBody("");
      setLinkUrl("");
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : t("support.sendFailed"));
    } finally {
      sending.current = false;
      setSubmitting(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="md">
      <Button
        variant="outlined"
        startIcon={<ArrowBack />}
        onClick={() =>
          router.push(adminHref(locale, "/admin/support/notifications"))
        }
        sx={{ mb: 2 }}
      >
        {t("support.backToList")}
      </Button>

      <AdminPageHeader
        title={t("support.sendTitle")}
        subtitle={t("support.sendSubtitle")}
      />

      <Paper sx={{ p: 2, display: "flex", flexDirection: "column", gap: 2 }}>
        <ToggleButtonGroup
          exclusive
          value={mode}
          onChange={(_, value) => value && setMode(value)}
          size="small"
        >
          <ToggleButton value="SINGLE">{t("support.modeSingle")}</ToggleButton>
          <ToggleButton value="BROADCAST">
            {t("support.modeBroadcast")}
          </ToggleButton>
        </ToggleButtonGroup>

        {mode === "SINGLE" ? (
          <UserEmailLookup
            lookup={lookupRecipientEmail}
            value={selectedUser}
            onChange={setSelectedUser}
            label={t("support.recipientUser")}
            helperText={t("support.lookupUserHelper")}
            required
          />
        ) : (
          <TextField
            select
            label={t("support.recipientGroup")}
            value={targetGroup}
            onChange={(e) => setTargetGroup(e.target.value)}
          >
            {BROADCAST_GROUP_OPTIONS.map((opt) => (
              <MenuItem
                key={opt.value}
                value={opt.value}
                disabled={opt.value === "Affiliates"}
              >
                {getBroadcastGroupLabel(opt.value)}
              </MenuItem>
            ))}
          </TextField>
        )}

        <TextField
          select
          label={t("support.messageType")}
          value={type}
          onChange={(e) => setType(e.target.value)}
        >
          {NOTIFICATION_TYPE_OPTIONS.map((opt) => (
            <MenuItem key={opt.value} value={opt.value}>
              {getNotificationTypeLabel(opt.value)}
            </MenuItem>
          ))}
        </TextField>

        <TextField
          label={t("common.title")}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />

        <TextField
          label={t("support.messageBody")}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          multiline
          minRows={4}
          required
        />

        <TextField
          label={t("support.linkUrlOptional")}
          value={linkUrl}
          onChange={(e) => setLinkUrl(e.target.value)}
          placeholder={t("support.linkUrlPlaceholder")}
          helperText={t("support.linkUrlHelper")}
        />

        {error && (
          <AdminErrorDialog message={error} onClose={() => setError(null)} />
        )}
        {missingFieldsDialog}
        <AdminSuccessDialog
          open={Boolean(result)}
          message={result ?? ""}
          onConfirm={() => setResult(null)}
        />

        <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            variant="contained"
            onClick={handleSubmit}
            disabled={submitting}
          >
            {submitting
              ? t("support.sending")
              : mode === "SINGLE"
                ? t("support.send")
                : t("support.confirmBroadcast")}
          </Button>
          <Button
            variant="outlined"
            onClick={() =>
              router.push(adminHref(locale, "/admin/support/notifications"))
            }
          >
            {t("common.cancel")}
          </Button>
        </Box>
      </Paper>
    </AdminPage>
  );
}
