"use client";
import { useTranslations } from "next-intl";
import { Box, Chip, Typography } from "@mui/material";
import names from "@/config/secretNames.json";
import type { RuntimeSecretName } from "@/lib/config/runtimeSecretFlags";

export function SecretStatus({
  name,
  configured,
  optional = false,
}: {
  name: RuntimeSecretName;
  configured: boolean;
  optional?: boolean;
}) {
  const t = useTranslations("admin.system.credentials");
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1,
        justifyContent: "space-between",
        flexWrap: "wrap",
      }}
    >
      <Typography
        component="code"
        variant="body2"
        sx={{ overflowWrap: "anywhere" }}
      >
        {names[name]}
      </Typography>
      <Chip
        size="small"
        color={configured ? "success" : "default"}
        variant="outlined"
        label={t(configured ? "configured" : optional ? "optional" : "missing")}
      />
    </Box>
  );
}

export function SecretHelp() {
  const t = useTranslations("admin.system.credentials");
  return (
    <Typography
      variant="body2"
      color="text.secondary"
      className="admin-secret-help"
      sx={{ display: "block" }}
    >
      {t("help")}
    </Typography>
  );
}
