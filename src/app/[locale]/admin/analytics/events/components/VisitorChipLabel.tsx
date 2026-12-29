"use client";

import { Chip } from "@mui/material";
import { PersonOutlined } from "@mui/icons-material";

const GREEN_BG = "#e8f5e9";
const GREEN_TEXT = "#2e7d32";
const GREEN_BORDER = "#a5d6a7";

export default function VisitorChip({ label }: { label: string }) {
  return (
    <Chip
      size="small"
      icon={
        <PersonOutlined
          sx={{ fontSize: 16, color: `${GREEN_TEXT} !important` }}
        />
      }
      label={label}
      sx={{
        bgcolor: GREEN_BG,
        color: GREEN_TEXT,
        border: `1px solid ${GREEN_BORDER}`,
        fontWeight: 500,
        maxWidth: "100%",
        "& .MuiChip-label": { px: 0.5 },
      }}
    />
  );
}
