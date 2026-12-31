"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Typography,
  Paper,
  Alert,
  LinearProgress,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from "@mui/material";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { type ImportMessageSeverity } from "@/lib/admin/formatAdminImportMessage";
import SingleImportTab from "../components/SingleImportTab";

export default function ImportOfficialData() {
  const t = useTranslations("admin");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState(0);

  const [messageSeverity, setMessageSeverity] =
    useState<ImportMessageSeverity>("info");
  const dialogTitleKey =
    messageSeverity === "success"
      ? "system.import.resultDialog.successTitle"
      : messageSeverity === "error"
        ? "system.import.resultDialog.errorTitle"
        : messageSeverity === "warning"
          ? "system.import.resultDialog.warningTitle"
          : "system.import.resultDialog.infoTitle";

  return (
    <AdminPage maxWidth="xl">
      <AdminPageHeader title={t("system.import.title")} />

      <Paper
        elevation={0}
        sx={{
          p: 2,
          mt: 3,
          bgcolor: "background.default",
          border: "1px solid",
          borderColor: "divider",
          borderRadius: 2,
        }}
      >
        <SingleImportTab
          loading={loading}
          onLoadingChange={setLoading}
          onMessage={(text, severity) => {
            setMessage(text);
            setMessageSeverity(severity);
          }}
          onProgress={setProgress}
        />
      </Paper>

      <Dialog
        open={loading}
        maxWidth="sm"
        fullWidth
        onClose={() => {
          /* controlled by loading; ignore backdrop / Escape while importing */
        }}
      >
        <DialogTitle>{t("system.import.importingBtn")}</DialogTitle>
        <DialogContent>
          <Typography
            variant="body2"
            color="primary"
            sx={{ mb: 1.5, fontWeight: 600 }}
          >
            {t("system.import.importing", { progress })}
          </Typography>
          <LinearProgress variant="determinate" value={progress} />
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ mt: 1.25, display: "block" }}
          >
            {t("system.import.importingHint")}
          </Typography>
        </DialogContent>
      </Dialog>

      {message && !loading && messageSeverity === "error" ? (
        <AdminErrorDialog
          title={t(dialogTitleKey)}
          message={message}
          onClose={() => setMessage("")}
        />
      ) : (
        <Dialog
          open={Boolean(message) && !loading}
          onClose={() => setMessage("")}
          maxWidth="sm"
          fullWidth
        >
          <DialogTitle>{t(dialogTitleKey)}</DialogTitle>
          <DialogContent>
            <Alert severity={messageSeverity} sx={{ alignItems: "flex-start" }}>
              {message}
            </Alert>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button
              variant="contained"
              onClick={() => setMessage("")}
              autoFocus
            >
              {t("common.close")}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
