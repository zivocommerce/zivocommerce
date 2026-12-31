"use client";

import { useId, useState, type ReactNode } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from "@mui/material";
import { ErrorOutlined } from "@mui/icons-material";
import { useTranslations } from "next-intl";

interface AdminErrorDialogProps {
  title?: string;
  action?: ReactNode;
  message: string;
  onClose?: () => void;
}

export default function AdminErrorDialog({
  title,
  action,
  message,
  onClose,
}: AdminErrorDialogProps) {
  const t = useTranslations("admin");
  const [dismissed, setDismissed] = useState<string>();
  const close = onClose ?? (() => setDismissed(message));
  const titleId = useId();
  const messageId = useId();

  if (!onClose && dismissed === message)
    return (
      <div role="status">
        {message} {action}
      </div>
    );
  return (
    <Dialog
      open
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onClose={close}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle
        id={titleId}
        sx={{ textAlign: "center", color: "error.main" }}
      >
        <ErrorOutlined sx={{ display: "block", mx: "auto", mb: 1 }} />
        {title ?? t("common.operationFailed")}
      </DialogTitle>
      <DialogContent>
        <DialogContentText
          id={messageId}
          sx={{
            textAlign: "center",
            overflowWrap: "anywhere",
            whiteSpace: "pre-line",
          }}
        >
          {message}
        </DialogContentText>
      </DialogContent>
      <DialogActions sx={{ justifyContent: "center", pb: 3 }}>
        {action}
        <Button autoFocus variant="contained" onClick={close}>
          {t("common.confirm")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
