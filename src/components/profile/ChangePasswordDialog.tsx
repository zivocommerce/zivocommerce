"use client";

import { isValidNewPassword } from "@/config/passwordPolicy";
import { loginCopy } from "@/i18n/login/authError";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import {
  Button,
  TextField,
  Alert,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";

interface ChangePasswordDialogProps {
  onClose: () => void;
}

export default function ChangePasswordDialog({
  onClose,
}: ChangePasswordDialogProps) {
  const copy = loginCopy(useLocale());
  const t = useTranslations("frontend");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [fieldError, setFieldError] = useState<"password" | "confirm" | null>(
    null,
  );
  const passwordRef = useRef<HTMLInputElement>(null);
  const confirmRef = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);
  const requestInProgress = useRef(false);
  const mounted = useRef(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(closeTimer.current);
    };
  }, []);

  const handleChangePassword = async () => {
    if (requestInProgress.current || message?.type === "success") return;
    setMessage(null);

    if (!isValidNewPassword(newPassword)) {
      setFieldError("password");
      passwordRef.current?.focus();
      return;
    }
    if (newPassword !== confirmPassword) {
      setFieldError("confirm");
      confirmRef.current?.focus();
      return;
    }
    setFieldError(null);
    requestInProgress.current = true;
    setSubmitting(true);
    try {
      const { error } = await getGen3BrowserClient().auth.changePassword({
        currentPassword: oldPassword,
        newPassword,
      });
      if (error) throw error;
      if (!mounted.current) return;
      setMessage({ type: "success", text: t("persona.secretSwapOk") });
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      closeTimer.current = setTimeout(onClose, 1500);
    } catch {
      if (mounted.current) {
        setMessage({ type: "error", text: t("persona.secretSwapMissed") });
      }
    } finally {
      requestInProgress.current = false;
      if (mounted.current) setSubmitting(false);
    }
  };

  return (
    <Dialog
      open
      onClose={submitting ? undefined : onClose}
      maxWidth="sm"
      fullWidth
      className="zivo-sheet zivo-sheet--hearth zivo-persona-sheetform-sheet"
    >
      <DialogTitle>{t("persona.swapSecret")}</DialogTitle>
      <DialogContent className="zivo-persona-sheetform-sheet-matter">
        {message && (
          <Alert severity={message.type} sx={{ mb: 2 }}>
            {message.text}
          </Alert>
        )}
        <TextField
          fullWidth
          type="password"
          disabled={submitting || message?.type === "success"}
          label={t("persona.presentSecret")}
          autoComplete="current-password"
          value={oldPassword}
          onChange={(e) => setOldPassword(e.target.value)}
          sx={{ mb: 2, mt: 1 }}
        />
        <TextField
          fullWidth
          type="password"
          disabled={submitting || message?.type === "success"}
          label={t("persona.freshSecret")}
          autoComplete="new-password"
          value={newPassword}
          inputRef={passwordRef}
          error={fieldError === "password"}
          helperText={
            fieldError === "password" ? copy["SecretRules"] : undefined
          }
          onChange={(e) => {
            setFieldError(null);
            setNewPassword(e.target.value);
          }}
          sx={{ mb: 2 }}
        />
        <TextField
          fullWidth
          type="password"
          disabled={submitting || message?.type === "success"}
          label={t("persona.affirmSecret")}
          autoComplete="new-password"
          value={confirmPassword}
          inputRef={confirmRef}
          error={fieldError === "confirm"}
          helperText={
            fieldError === "confirm" ? t("persona.secretDiffer") : undefined
          }
          onChange={(e) => {
            setFieldError(null);
            setConfirmPassword(e.target.value);
          }}
        />
      </DialogContent>
      <DialogActions>
        <Button
          disabled={submitting}
          onClick={onClose}
          className="zivo-persona-sheetform-abort"
        >
          {t("shared.dismiss")}
        </Button>
        <Button
          variant="contained"
          onClick={handleChangePassword}
          disabled={
            submitting || !oldPassword || !newPassword || !confirmPassword
          }
          className="zivo-persona-sheetform-sendoff"
        >
          {t("shared.affirm")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
