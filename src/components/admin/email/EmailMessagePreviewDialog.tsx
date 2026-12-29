"use client";

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import CircularProgress from "@mui/material/CircularProgress";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { sanitizeHtml } from "@/lib/security/sanitizeHtml";
import { classifyEmailIssue } from "@/lib/admin/emailUiMessage";

export type EmailMessageRow = {
  id: string;
  direction?: string;
  status?: string;
  fromAddress?: string;
  toAddress?: string;
  subject?: string;
  bodyHtml?: string | null;
  bodyText?: string | null;
  unread?: boolean;
  errorMessage?: string | null;
  sentAt?: string | null;
  receivedAt?: string | null;
  createdAt?: string | null;
  relatedType?: string | null;
  relatedId?: string | null;
};

type Props = {
  message: EmailMessageRow | null;
  bodyLoading?: boolean;
  bodyError?: string;
  onClose: () => void;
};

export default function EmailMessagePreviewDialog({
  message: incoming,
  bodyLoading = false,
  bodyError = "",
  onClose,
}: Props) {
  const t = useTranslations("admin");
  // Keep rendering the last message during the close transition: removing text
  // nodes there crashes when browser translation (e.g. iOS Chrome) has wrapped them.
  const [lastMessage, setLastMessage] = useState(incoming);
  if (incoming && incoming !== lastMessage) setLastMessage(incoming);
  const message = incoming ?? lastMessage;

  return (
    <Dialog open={Boolean(incoming)} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>{message?.subject}</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {t("email.from")}: {message?.fromAddress}
          <br />
          {t("email.to")}: {message?.toAddress}
          <br />
          {t("common.status")}: {message?.status}
          {message?.errorMessage ? (
            <>
              <br />
              {t("email.error")}:{" "}
              {classifyEmailIssue(message.errorMessage) === "notConfigured"
                ? t("email.notConfigured")
                : classifyEmailIssue(message.errorMessage) === "auth"
                  ? t("email.smtpAuthHint")
                  : t("email.sendFailed")}
            </>
          ) : null}
        </Typography>
        {bodyLoading ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
            <CircularProgress size={28} />
          </Box>
        ) : bodyError ? (
          <Typography color="error">{bodyError}</Typography>
        ) : message?.bodyHtml ? (
          <Box
            sx={{
              border: "1px solid",
              borderColor: "divider",
              p: 2,
              borderRadius: 1,
            }}
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(message.bodyHtml) }}
          />
        ) : (
          <Typography sx={{ whiteSpace: "pre-wrap" }}>
            {message?.bodyText || "—"}
          </Typography>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{t("common.close")}</Button>
      </DialogActions>
    </Dialog>
  );
}
