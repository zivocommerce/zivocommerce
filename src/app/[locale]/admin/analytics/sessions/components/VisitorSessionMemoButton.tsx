"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { EditNoteOutlined } from "@mui/icons-material";
import { updateVisitorSessionNote } from "@/lib/admin/fetchAnalytics";
import {
  parseVisitorSessionNote,
  serializeVisitorSessionNote,
  VISITOR_NOTE_COLOR_IDS,
  VISITOR_NOTE_TONES,
  type VisitorNoteColorId,
} from "@/lib/admin/visitorSessionNote";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

type VisitorSessionMemoButtonProps = {
  visitorId: string;
  initialNote?: string | null;
  onSaved: (visitorId: string, note: string | null) => void;
};

export default function VisitorSessionMemoButton({
  visitorId,
  initialNote,
  onSaved,
}: VisitorSessionMemoButtonProps) {
  const t = useTranslations("admin");
  const parsedNote = parseVisitorSessionNote(initialNote);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(parsedNote.text);
  const [draftColor, setDraftColor] = useState<VisitorNoteColorId | null>(
    parsedNote.color,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const noteText = parsedNote.text.trim();
  const tone = parsedNote.color ? VISITOR_NOTE_TONES[parsedNote.color] : null;
  const hasNote = Boolean(noteText || parsedNote.color);

  const handleOpen = () => {
    const parsed = parseVisitorSessionNote(initialNote);
    setDraft(parsed.text);
    setDraftColor(parsed.color);
    setError("");
    setOpen(true);
  };

  const handleClose = () => {
    if (saving) return;
    setOpen(false);
  };

  const handleSave = async () => {
    setSaving(true);
    startNavigationProgress({ hold: true });
    setError("");
    const encoded = serializeVisitorSessionNote({
      color: draftColor,
      text: draft,
    });
    try {
      await updateVisitorSessionNote(visitorId, encoded ?? "");
      onSaved(visitorId, encoded);
      setOpen(false);
    } catch (err) {
      console.error("Failed to save visitor note:", err);
      setError(
        err instanceof Error ? err.message : t("analytics.memoSaveFailed"),
      );
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  return (
    <>
      <Tooltip
        title={
          hasNote ? (
            <Box sx={{ maxWidth: 240 }}>
              <Typography variant="caption" sx={{ display: "block", mb: 0.5 }}>
                {t("analytics.memo")}
              </Typography>
              <Typography variant="body2">
                {noteText ||
                  (parsedNote.color
                    ? t(`analytics.memoColors.${parsedNote.color}`)
                    : "")}
              </Typography>
            </Box>
          ) : (
            t("analytics.addMemo")
          )
        }
        slotProps={{
          tooltip: {
            sx: hasNote
              ? {
                  bgcolor: "grey.800",
                  color: "grey.100",
                  p: 1.25,
                  borderRadius: 1,
                }
              : undefined,
          },
        }}
      >
        <IconButton
          size="small"
          onClick={handleOpen}
          aria-label={t("analytics.memoAria")}
          sx={{
            color: tone ? tone.fg : hasNote ? "#1565c0" : "action.active",
            bgcolor: tone ? tone.bg : hasNote ? "#e3f2fd" : "transparent",
            border: "1px solid",
            borderColor: tone
              ? tone.border
              : hasNote
                ? "#90caf9"
                : "transparent",
            "&:hover": {
              bgcolor: tone ? tone.bg : hasNote ? "#bbdefb" : "action.hover",
              borderColor: tone ? tone.border : hasNote ? "#64b5f6" : "divider",
            },
          }}
        >
          <EditNoteOutlined sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>

      <Dialog
        open={open}
        onClose={handleClose}
        maxWidth="sm"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: 2 } } }}
      >
        <DialogTitle sx={{ pb: 1, fontWeight: 700 }}>
          {t("analytics.memoDialogTitle")}
        </DialogTitle>
        <DialogContent sx={{ pt: 0 }}>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{ mb: 2, lineHeight: 1.6 }}
          >
            {t("analytics.memoDialogHint")}
          </Typography>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mb: 0.75 }}
          >
            {t("analytics.memoColor")}
          </Typography>
          <Box
            role="group"
            aria-label={t("analytics.memoColor")}
            sx={{ display: "flex", flexWrap: "wrap", gap: 1, mb: 0.75 }}
          >
            {VISITOR_NOTE_COLOR_IDS.map((id) => (
              <ColorSwatch
                key={id}
                label={t(`analytics.memoColors.${id}`)}
                swatch={VISITOR_NOTE_TONES[id].swatch}
                ring={VISITOR_NOTE_TONES[id].border}
                selected={draftColor === id}
                onClick={() =>
                  setDraftColor((current) => (current === id ? null : id))
                }
              />
            ))}
            <ColorSwatch
              label={t("analytics.memoColorNone")}
              ring="#cdd5e0"
              selected={draftColor === null}
              onClick={() => setDraftColor(null)}
            />
          </Box>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: "block", mb: 1.5 }}
          >
            {t("analytics.memoColorHint")}
          </Typography>
          <TextField
            autoFocus
            fullWidth
            multiline
            minRows={4}
            maxRows={10}
            size="small"
            placeholder={t("analytics.memoPlaceholder")}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            error={Boolean(error)}
            helperText={error || undefined}
          />
        </DialogContent>
        <DialogActions sx={{ px: 2, pb: 2.5, pt: 0 }}>
          <Button onClick={handleClose} disabled={saving} color="inherit">
            {t("common.cancel")}
          </Button>
          <Button onClick={handleSave} variant="contained" disabled={saving}>
            {saving ? t("common.saving") : t("common.save")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function ColorSwatch({
  label,
  swatch,
  ring,
  selected,
  onClick,
}: {
  label: string;
  swatch?: string;
  ring?: string;
  selected: boolean;
  onClick: () => void;
}) {
  const ringColor = ring ?? swatch ?? "#cdd5e0";
  return (
    <Tooltip title={label}>
      <Box
        component="button"
        type="button"
        aria-label={label}
        aria-pressed={selected}
        onClick={onClick}
        sx={{
          width: 26,
          height: 26,
          p: 0,
          borderRadius: "50%",
          border: 0,
          cursor: "pointer",
          bgcolor: swatch ?? "#fff",
          backgroundImage: swatch
            ? undefined
            : "linear-gradient(135deg, transparent 46%, #c5ced9 46%, #c5ced9 54%, transparent 54%)",
          boxShadow: selected
            ? `0 0 0 2px #fff, 0 0 0 4px ${ringColor}`
            : "inset 0 0 0 1px rgba(28,36,51,0.18)",
          "&:hover": { filter: "brightness(0.95)" },
          "&:focus-visible": {
            outline: "2px solid #1d4e89",
            outlineOffset: 3,
          },
        }}
      />
    </Tooltip>
  );
}
