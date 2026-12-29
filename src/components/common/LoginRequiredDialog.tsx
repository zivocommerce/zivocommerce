"use client";

import { localizedPath } from "@/i18n/localizedPath";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
} from "@mui/material";

type LoginRequiredDialogProps = {
  open: boolean;
  locale: string;
  onClose: () => void;
  message?: string;
};

export default function LoginRequiredDialog({
  open,
  locale,
  onClose,
  message,
}: LoginRequiredDialogProps) {
  const t = useTranslations("bill");
  const router = useRouter();
  const [goingToLogin, setGoingToLogin] = useState(false);

  useEffect(() => {
    if (!open) setGoingToLogin(false);
  }, [open]);

  const goToLogin = () => {
    if (goingToLogin) return;
    setGoingToLogin(true);
    router.push(localizedPath(locale, "/login"));
  };

  return (
    <Dialog
      open={open}
      onClose={() => {
        if (goingToLogin) return;
        onClose();
      }}
      className="zivo-sheet zivo-sheet--hearth zivo-signin-needed-sheet"
      aria-labelledby="zivo-signin-needed-headingtext"
      onClick={(event) => event.stopPropagation()}
    >
      <DialogContent>
        <DialogContentText
          id="zivo-signin-needed-headingtext"
          className="zivo-signin-needed-note"
          component="p"
        >
          {message ?? t("settle.signinNeeded")}
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button
          onClick={onClose}
          className="zivo-signin-needed-abort"
          color="inherit"
          disabled={goingToLogin}
        >
          {t("settle.dismiss")}
        </Button>
        <Button
          onClick={goToLogin}
          variant="contained"
          className="zivo-signin-needed-authsign-inside"
          disableElevation
          disabled={goingToLogin}
          aria-busy={goingToLogin}
        >
          {goingToLogin
            ? t("purchases.waiting")
            : t("settle.enterInsidePresently")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
