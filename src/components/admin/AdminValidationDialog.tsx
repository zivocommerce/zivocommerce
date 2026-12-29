"use client";

import { useState } from "react";
import { Dialog, DialogContent, Button, Box, Typography } from "@mui/material";
import { ErrorOutlined } from "@mui/icons-material";
import { useTranslations } from "next-intl";

interface AdminValidationDialogProps {
  open: boolean;
  fields: string[];
  onClose: () => void;
}

export default function AdminValidationDialog({
  open,
  fields,
  onClose,
}: AdminValidationDialogProps) {
  const t = useTranslations("admin");

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: "6px",
            border: "1px solid #eadfce",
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
              bgcolor: "#fbf3e4",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              mb: 0.5,
            }}
          >
            <ErrorOutlined sx={{ fontSize: 22, color: "#9a6700" }} />
          </Box>
          <Typography
            variant="h6"
            color="text.primary"
            sx={{ fontWeight: 600 }}
          >
            {t("common.missingFieldsTitle")}
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ lineHeight: 1.6, maxWidth: 320 }}
          >
            {t("common.missingFieldsHint")}
          </Typography>
          {fields.length > 0 ? (
            <Typography
              variant="body1"
              color="text.primary"
              sx={{ fontWeight: 600, lineHeight: 1.7, maxWidth: 320 }}
            >
              {fields.join(t("common.fieldListSeparator"))}
            </Typography>
          ) : null}
          <Button
            variant="contained"
            onClick={onClose}
            autoFocus
            sx={{
              mt: 1.5,
              minWidth: 120,
              px: 3,
              boxShadow: "none",
              bgcolor: "#9a6700",
              color: "#fafaf9",
              "&:hover": { boxShadow: "none", bgcolor: "#7c5200" },
            }}
          >
            {t("common.confirm")}
          </Button>
        </Box>
      </DialogContent>
    </Dialog>
  );
}

export function useAdminMissingFields() {
  const [missingFields, setMissingFields] = useState<string[]>([]);

  return {
    missingFields,
    setMissingFields,
    missingFieldsDialog: (
      <AdminValidationDialog
        open={missingFields.length > 0}
        fields={missingFields}
        onClose={() => setMissingFields([])}
      />
    ),
  };
}
