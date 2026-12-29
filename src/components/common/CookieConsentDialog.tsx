"use client";
import type { CookieCopy } from "@/config/cookieConsent";
import {
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
} from "@mui/material";

export default function CookieConsentDialog({
  open,
  copy,
  onAccept,
  onClose,
}: {
  open: boolean;
  copy: CookieCopy;
  onAccept: () => void;
  onClose?: () => void;
}) {
  return (
    <Dialog
      open={open}
      maxWidth="sm"
      fullWidth
      onClose={onClose}
      className="zivo-sheet zivo-sheet--grained zivo-crumb-assent-sheet"
    >
      <DialogTitle sx={{ overflowWrap: "anywhere" }}>{copy.title}</DialogTitle>
      <DialogContent className="zivo-crumb-assent-sheet-matter">
        <Typography
          className="zivo-crumb-assent-note"
          component="p"
          sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
        >
          {copy.message}
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button
          onClick={onAccept}
          variant="contained"
          className="zivo-crumb-assent-allow"
          sx={{ overflowWrap: "anywhere", whiteSpace: "normal" }}
          disableElevation
        >
          {copy.accept}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
