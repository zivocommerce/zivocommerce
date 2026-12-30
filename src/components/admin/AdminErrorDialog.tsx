"use client";

import { useId } from "react";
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
  title: string;
  message: string;
  onClose: () => void;
}

export default function AdminErrorDialog({
  title,
  message,
  onClose,
}: AdminErrorDialogProps) {
  const t = useTranslations("admin");
  const titleId = useId();
  const messageId = useId();

  return (
    <Dialog
      open
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={messageId}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
    >
      <DialogTitle
        id={titleId}
        sx={{ textAlign: "center", color: "error.main" }}
      >
        <ErrorOutlined sx={{ display: "block", mx: "auto", mb: 1 }} />
        {title}
      </DialogTitle>
      <DialogContent>
        <DialogContentText
          id={messageId}
          sx={{ textAlign: "center", overflowWrap: "anywhere" }}
        >
          {message}
        </DialogContentText>
      </DialogContent>
      <DialogActions sx={{ justifyContent: "center", pb: 3 }}>
        <Button autoFocus variant="contained" onClick={onClose}>
          {t("common.confirm")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
