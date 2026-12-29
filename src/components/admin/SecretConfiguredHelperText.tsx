"use client";

import { useTranslations } from "next-intl";
import { Box, Chip } from "@mui/material";

/** FormHelperText renders a paragraph, so the badge must also be inline. */
export default function SecretConfiguredHelperText({
  configured,
  keepText,
  emptyText,
}: {
  configured: boolean;
  keepText: string;
  emptyText: string;
}) {
  const t = useTranslations("admin");
  if (!configured) return emptyText;
  return (
    <Box
      component="span"
      sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}
    >
      <Chip
        component="span"
        size="small"
        color="success"
        variant="outlined"
        label={t("system.version.secretConfiguredBadge")}
      />
      {keepText}
    </Box>
  );
}
