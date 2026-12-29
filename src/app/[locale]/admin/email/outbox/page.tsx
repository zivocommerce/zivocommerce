"use client";

import { useTranslations } from "next-intl";
import { Box, Typography } from "@mui/material";
import EmailMessageList from "@/components/admin/email/EmailMessageList";

export default function EmailOutboxPage() {
  const t = useTranslations("admin");

  return (
    <Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {t("email.outboxIntro")}
      </Typography>
      <EmailMessageList direction="OUTBOUND" />
    </Box>
  );
}
