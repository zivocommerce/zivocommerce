"use client";

import { useEffect, useRef, useState } from "react";
import {
  Button,
  Box,
  CircularProgress,
  Dialog,
  DialogContent,
  Typography,
} from "@mui/material";
import { CheckCircleOutlined } from "@mui/icons-material";
import { useTranslations } from "next-intl";
import {
  isCurrentNavigationProgress,
  startNavigationProgress,
  completeNavigationProgress,
} from "@/utils/navigationProgress";

interface AdminSuccessDialogProps {
  open: boolean;
  title?: string;
  message: string;
  onConfirm: () => void;
}

export default function AdminSuccessDialog({
  open,
  title,
  message,
  onConfirm,
}: AdminSuccessDialogProps) {
  const t = useTranslations("admin");
  const dialogTitle = title ?? t("common.saveSuccess");
  const [confirming, setConfirming] = useState(false);
  const progressToken = useRef(0);

  useEffect(() => {
    if (open || !confirming) return;
    // Parent closed the dialog instead of leaving the page. A later
    // startNavigationProgress (banner forms) owns the bar — don't end it.
    if (isCurrentNavigationProgress(progressToken.current)) {
      completeNavigationProgress();
    }
    setConfirming(false);
  }, [open, confirming]);

  const handleConfirm = () => {
    if (confirming) return;
    setConfirming(true);
    // router.push is not an <a> click, so the top bar would otherwise stay idle
    // until the next page finally mounts.
    progressToken.current = startNavigationProgress();
    onConfirm();
  };

  return (
    <Dialog
      open={open}
      onClose={handleConfirm}
      maxWidth="xs"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: "6px",
            border: "1px solid #cfe3d6",
            boxShadow: "none",
            px: 1,
            py: 0.5,
          },
        },
      }}
    >
      <DialogContent sx={{ pt: 3, pb: 2.5 }}>
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            textAlign: "center",
            gap: 1.5,
          }}
        >
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: "8px",
              bgcolor: "#e7f6ee",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              mb: 0.5,
            }}
          >
            <CheckCircleOutlined sx={{ fontSize: 22, color: "#157347" }} />
          </Box>
          <Typography
            variant="h6"
            color="text.primary"
            sx={{ fontWeight: 600 }}
          >
            {dialogTitle}
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ lineHeight: 1.6, maxWidth: 280 }}
          >
            {message}
          </Typography>
          <Button
            type="button"
            variant="contained"
            onClick={handleConfirm}
            autoFocus
            aria-busy={confirming}
            aria-disabled={confirming}
            startIcon={
              confirming ? (
                <CircularProgress size={16} color="inherit" />
              ) : undefined
            }
            sx={{
              mt: 1.5,
              minWidth: 120,
              px: 3,
              boxShadow: "none",
              bgcolor: "#157347",
              color: "#fafaf9",
              pointerEvents: confirming ? "none" : "auto",
              "&:hover": { boxShadow: "none", bgcolor: "#0f5c38" },
            }}
          >
            {t("common.confirm")}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}
