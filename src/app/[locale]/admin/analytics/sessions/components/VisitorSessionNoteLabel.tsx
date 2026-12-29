"use client";

import { Box, Typography } from "@mui/material";
import { useTranslations } from "next-intl";
import {
  parseVisitorSessionNote,
  VISITOR_NOTE_NEUTRAL,
  VISITOR_NOTE_TONES,
} from "@/lib/admin/visitorSessionNote";

type VisitorSessionNoteLabelProps = {
  note?: string | null;
};

export default function VisitorSessionNoteLabel({
  note,
}: VisitorSessionNoteLabelProps) {
  const t = useTranslations("admin");
  const parsed = parseVisitorSessionNote(note);
  const text = parsed.text.trim();
  const tone = parsed.color ? VISITOR_NOTE_TONES[parsed.color] : null;

  if (!text && !tone) return null;
  const surface = tone ?? VISITOR_NOTE_NEUTRAL;
  return (
    <Box
      sx={{
        mt: 1.5,
        p: 1.25,
        borderRadius: 1,
        bgcolor: surface.bg,
        border: "1px solid",
        borderColor: surface.border,
        boxShadow: tone ? `inset 3px 0 0 ${tone.swatch}` : undefined,
      }}
    >
      <Typography
        variant="caption"
        sx={{ color: surface.fg, opacity: 0.72, display: "block", mb: 0.5 }}
      >
        {t("analytics.adminNote")}
      </Typography>
      {text ? (
        <Typography
          variant="body2"
          sx={{ color: surface.fg, lineHeight: 1.55, whiteSpace: "pre-wrap" }}
        >
          {text}
        </Typography>
      ) : null}
    </Box>
  );
}
