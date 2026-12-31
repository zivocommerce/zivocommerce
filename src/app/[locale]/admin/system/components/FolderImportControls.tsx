"use client";

import {
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Typography,
} from "@mui/material";
import { Upload, FolderOpen } from "@mui/icons-material";
import { useTranslations } from "next-intl";
import { useState } from "react";

export type ImportConfirmMode =
  | "skip"
  | "overwrite"
  | "shipping"
  | "update"
  | "shippingUpdate";

interface FolderImportControlsProps {
  folder: FileList | null;
  onFolderSelect: (files: FileList | null) => void;
  onImport: () => void;
  loading: boolean;
  folderLabel: string;
  importLabel?: string;
  hint?: string;
  statusText?: string;
  /** How this step treats records that already exist. */
  confirmMode?: ImportConfirmMode;
  showUpdateExisting?: boolean;
  updateExisting?: boolean;
  onUpdateExistingChange?: (value: boolean) => void;
  showOverwriteStock?: boolean;
  overwriteStock?: boolean;
  onOverwriteStockChange?: (value: boolean) => void;
}

export default function FolderImportControls({
  folder,
  onFolderSelect,
  onImport,
  loading,
  folderLabel,
  importLabel,
  hint,
  statusText,
  confirmMode = "skip",
  showUpdateExisting = false,
  updateExisting = false,
  onUpdateExistingChange,
  showOverwriteStock = false,
  overwriteStock = false,
  onOverwriteStockChange,
}: FolderImportControlsProps) {
  const t = useTranslations("admin");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const resolvedConfirmMode =
    updateExisting && confirmMode === "shipping"
      ? "shippingUpdate"
      : updateExisting
        ? "update"
        : confirmMode;
  const confirmBodyKey =
    resolvedConfirmMode === "overwrite"
      ? "system.import.confirm.overwrite"
      : resolvedConfirmMode === "shipping"
        ? "system.import.confirm.shipping"
        : resolvedConfirmMode === "shippingUpdate"
          ? "system.import.confirm.shippingUpdate"
          : resolvedConfirmMode === "update"
            ? "system.import.confirm.update"
            : "system.import.confirm.skip";

  const handleConfirm = () => {
    setConfirmOpen(false);
    onImport();
  };

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        flex: 1,
        p: 1.5,
        borderRadius: 1.5,
        border: "1px dashed",
        borderColor: loading ? "primary.main" : "divider",
        bgcolor: loading ? "action.selected" : "grey.50",
        transition: "border-color 0.2s ease, background-color 0.2s ease",
      }}
    >
      {hint && (
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ lineHeight: 1.5 }}
        >
          {hint}
        </Typography>
      )}
      <Button
        variant="outlined"
        component="label"
        disabled={loading}
        startIcon={<FolderOpen fontSize="small" />}
        fullWidth
        sx={{
          justifyContent: "flex-start",
          textTransform: "none",
          py: 1.25,
          bgcolor: "background.paper",
          borderColor: "divider",
          color: "text.primary",
          boxShadow: "inset 0 0 0 1px transparent",
          "&:hover": {
            bgcolor: "background.paper",
            borderColor: "primary.main",
          },
          "& input[type='file']": {
            display: "none",
          },
        }}
      >
        {folderLabel}
        <input
          type="file"
          hidden
          autoComplete="off"
          webkitdirectory=""
          multiple
          onChange={(e) => onFolderSelect(e.target.files)}
        />
      </Button>
      {folder && folder.length > 0 && (
        <Typography variant="body2" color="text.secondary">
          {statusText ?? t("system.import.folderSelected")}
        </Typography>
      )}
      {showUpdateExisting && (
        <FormControlLabel
          control={
            <Checkbox
              checked={updateExisting}
              onChange={(event) =>
                onUpdateExistingChange?.(event.target.checked)
              }
              disabled={loading}
            />
          }
          label={t("system.import.updateExisting")}
        />
      )}
      {showOverwriteStock && updateExisting && (
        <FormControlLabel
          control={
            <Checkbox
              checked={overwriteStock}
              onChange={(event) =>
                onOverwriteStockChange?.(event.target.checked)
              }
              disabled={loading}
            />
          }
          label={t("system.import.overwriteStock")}
        />
      )}
      <Button
        variant="contained"
        startIcon={
          loading ? (
            <CircularProgress size={16} color="inherit" />
          ) : (
            <Upload fontSize="small" />
          )
        }
        onClick={() => setConfirmOpen(true)}
        disabled={loading || !folder}
        fullWidth
        sx={{
          mt: "auto",
          textTransform: "none",
          py: 1.25,
          "& .MuiButton-startIcon": {
            color: "inherit",
            opacity: 0.9,
          },
        }}
      >
        {importLabel ?? t("system.import.startImport")}
      </Button>

      <Dialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>{t("system.import.confirm.title")}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
            {t(confirmBodyKey)}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setConfirmOpen(false)}>
            {t("common.cancel")}
          </Button>
          <Button variant="contained" onClick={handleConfirm} autoFocus>
            {t("system.import.confirm.continue")}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
