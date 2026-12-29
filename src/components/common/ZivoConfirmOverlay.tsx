"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

type ZivoConfirmOverlayProps = {
  open: boolean;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  confirming?: boolean;
  errorMessage?: string | null;
};

export default function ZivoConfirmOverlay({
  open,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  confirming = false,
  errorMessage = null,
}: ZivoConfirmOverlayProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!open || !mounted) return null;

  return createPortal(
    <div
      className="zivo-affirm-veil zivo-sendback-sendoff-veil"
      role="dialog"
      aria-modal="true"
      aria-labelledby="zivo-affirm-note"
      onClick={confirming ? undefined : onCancel}
    >
      <div
        className="zivo-affirm-sheet zivo-sendback-affirm-sheet"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="zivo-affirm-sheet__core">
          <p
            id="zivo-affirm-note"
            className="zivo-affirm-note zivo-sendback-affirm-note"
          >
            {message}
          </p>
          {errorMessage && (
            <p
              className="zivo-affirm-fault zivo-sendback-affirm-fault"
              role="alert"
            >
              {errorMessage}
            </p>
          )}
        </div>
        <div className="zivo-affirm-acts zivo-sendback-affirm-acts">
          <button
            type="button"
            className="zivo-affirm-ctl zivo-affirm-ctl--faint zivo-sendback-affirm-ctl zivo-sendback-affirm-ctl--faint"
            onClick={onCancel}
            disabled={confirming}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="zivo-affirm-ctl zivo-affirm-ctl--risk zivo-sendback-affirm-ctl zivo-sendback-affirm-ctl--risk"
            onClick={onConfirm}
            disabled={confirming}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
