"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useEffect, useRef, useState } from "react";
import { MarkEmailRead } from "@mui/icons-material";
import AdminLink from "@/components/admin/AdminLink";
import { useTranslations } from "next-intl";
import { Alert, Box, Button, Typography } from "@mui/material";
import EmailMessageList, {
  type EmailMarkAllHandle,
} from "@/components/admin/email/EmailMessageList";
import { useEmailSetupReady } from "@/components/admin/email/EmailSetupContext";
import { useUnreadInboundEmails } from "@/hooks/useUnreadInboundEmails";
import { getGen3EmailSettings } from "@/lib/admin/gen3EmailSettings";
import { EMAIL_MODULE_CONFIG_KEYS } from "@/config/emailModule";

export default function EmailInboxPage() {
  const t = useTranslations("admin");
  const { count, countLabel, refresh } = useUnreadInboundEmails();
  const mailReady = useEmailSetupReady();
  const [imapEnabled, setImapEnabled] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncFailed, setSyncFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [markingAll, setMarkingAll] = useState(false);
  const markAllHandle = useRef<EmailMarkAllHandle | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const { values } = await getGen3EmailSettings();
        const value = values[EMAIL_MODULE_CONFIG_KEYS.imapEnabled];
        if (!cancelled) {
          setImapEnabled(value === "true" || value === "1");
        }
      } catch {
        if (!cancelled) setImapEnabled(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const syncInbox = async () => {
    setSyncing(true);
    setSyncFailed(false);
    try {
      const response = await fetch("/api/admin/email/sync", {
        method: "POST",
      });
      if (!response.ok) throw new Error("Could not sync inbox");
      setRevision((value) => value + 1);
      await refresh();
    } catch {
      setSyncFailed(true);
    } finally {
      setSyncing(false);
    }
  };

  const showImapHint = mailReady === true && imapEnabled === false;
  const canSync = mailReady === true && imapEnabled === true;

  return (
    <Box>
      {showImapHint ? (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={
            <Button
              color="inherit"
              size="small"
              component={AdminLink}
              href="/admin/system/email-settings"
            >
              {t("email.goToImapSettings")}
            </Button>
          }
        >
          {t("email.inboxImapDisabledHint")}
        </Alert>
      ) : null}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 2,
          mb: 2,
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="body2" color="text.secondary">
            {t("email.inboxPageIntro")}
          </Typography>
          {canSync ? (
            <Typography variant="body2" color="text.secondary">
              {t("email.inboxIntro", { count: countLabel })}
            </Typography>
          ) : null}
        </Box>
        <Box sx={{ display: "flex", gap: 1, flexShrink: 0, ml: "auto" }}>
          <Button
            variant="outlined"
            size="small"
            onClick={() => void syncInbox()}
            disabled={!canSync || syncing || markingAll}
          >
            {t("email.syncInbox")}
          </Button>
          <Button
            variant="outlined"
            size="small"
            startIcon={<MarkEmailRead />}
            onClick={() => {
              if (count === 0 || markingAll) return;
              markAllHandle.current?.run();
            }}
            disabled={syncing || markingAll || count === 0}
            sx={{ flexShrink: 0 }}
          >
            {markingAll ? t("email.markingAllRead") : t("email.markAllRead")}
          </Button>
        </Box>
      </Box>
      {canSync ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t("email.inboxHistoryHint")}
        </Typography>
      ) : null}
      {syncFailed && (
        <AdminErrorDialog
          message={t("email.syncFailed")}
          onClose={() => setSyncFailed(false)}
        />
      )}
      <EmailMessageList
        key={revision}
        direction="INBOUND"
        markAllHandle={markAllHandle}
        onMarkingAllChange={setMarkingAll}
      />
    </Box>
  );
}
