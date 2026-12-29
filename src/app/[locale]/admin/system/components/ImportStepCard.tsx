"use client";

import { Box, Paper, Typography } from "@mui/material";

interface ImportStepCardProps {
  step: number;
  title: string;
  children: React.ReactNode;
}

export default function ImportStepCard({
  step,
  title,
  children,
}: ImportStepCardProps) {
  return (
    <Paper
      elevation={0}
      sx={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        bgcolor: "background.paper",
        border: "1px solid",
        borderColor: "divider",
        borderRadius: 2,
        boxShadow: 1,
        overflow: "hidden",
        isolation: "isolate",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          gap: 1.5,
          px: 2,
          py: 1.5,
          bgcolor: "action.hover",
          borderBottom: "1px solid",
          borderColor: "divider",
        }}
      >
        <Box
          sx={{
            minWidth: 28,
            height: 28,
            borderRadius: 1,
            bgcolor: "primary.main",
            color: "primary.contrastText",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontWeight: 700,
            fontSize: "0.8125rem",
            flexShrink: 0,
          }}
        >
          {step}
        </Box>
        <Typography
          variant="subtitle1"
          sx={{ lineHeight: 1.3, fontWeight: 600 }}
        >
          {title}
        </Typography>
      </Box>
      <Box
        sx={{
          p: 2,
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minHeight: 0,
        }}
      >
        {children}
      </Box>
    </Paper>
  );
}
