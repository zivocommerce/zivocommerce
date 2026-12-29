"use client";

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
} from "@mui/material";

type AuthNoticeDialogProps = {
  open: boolean;
  title: string;
  email?: string;
  message: string;
  confirmLabel: string;
  children?: React.ReactNode;
  onConfirm: () => void;
};

export default function AuthNoticeDialog({
  open,
  title,
  email,
  message,
  confirmLabel,
  children,
  onConfirm,
}: AuthNoticeDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onConfirm}
      className="zivo-sheet zivo-sheet--hearth zivo-signin-needed-sheet zivo-gate-bulletin-sheet"
      aria-labelledby="zivo-gate-bulletin-headingtext"
      aria-describedby="zivo-gate-bulletin-note"
    >
      <DialogContent>
        <DialogContentText
          id="zivo-gate-bulletin-headingtext"
          className="zivo-signin-needed-note"
          component="p"
        >
          {title}
        </DialogContentText>
        {email ? (
          <DialogContentText className="zivo-gate-bulletin-mail" component="p">
            {email}
          </DialogContentText>
        ) : null}
        <DialogContentText
          id="zivo-gate-bulletin-note"
          className="zivo-signin-needed-cue"
          component="p"
        >
          {message}
        </DialogContentText>
        {children}
      </DialogContent>
      <DialogActions>
        <Button
          onClick={onConfirm}
          variant="contained"
          className="zivo-signin-needed-authsign-inside"
          disableElevation
          autoFocus
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
