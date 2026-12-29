"use client";

import { Dialog, IconButton } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";

type TicketImageLightboxProps = {
  open: boolean;
  src: string | null;
  onClose: () => void;
};

export default function TicketImageLightbox({
  open,
  src,
  onClose,
}: TicketImageLightboxProps) {
  return (
    <Dialog
      open={open && !!src}
      onClose={onClose}
      maxWidth={false}
      className="zivo-casefile-photo-viewer"
    >
      <IconButton
        className="zivo-casefile-photo-viewer-shut"
        onClick={onClose}
        aria-label="Dismiss"
      >
        <CloseIcon />
      </IconButton>
      {src && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={src} alt="" className="zivo-casefile-photo-viewer-photo" />
      )}
    </Dialog>
  );
}
