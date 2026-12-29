"use client";

import { Box, Button, ButtonGroup, TextField, Typography } from "@mui/material";
import { useTranslations } from "next-intl";
import {
  applyDurationPreset,
  DATE_DURATION_PRESETS,
  toDatetimeLocal,
  type DateDurationPreset,
} from "@/utils/adminDateRange";

interface AdminDateRangeFieldProps {
  startDate: string;
  endDate: string;
  onStartDateChange: (value: string) => void;
  onEndDateChange: (value: string) => void;
}

const PRESET_LABEL_KEYS: Record<string, string> = {
  "1m": "preset1m",
  "3m": "preset3m",
  "6m": "preset6m",
  "1y": "preset1y",
};

export default function AdminDateRangeField({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
}: AdminDateRangeFieldProps) {
  const t = useTranslations("admin");

  const applyPreset = (preset: DateDurationPreset) => {
    const next = applyDurationPreset(startDate, preset);
    onStartDateChange(next.start);
    onEndDateChange(next.end);
  };

  return (
    <Box sx={{ display: "grid", gap: 1.5 }}>
      <Box
        sx={{ display: "flex", flexWrap: "wrap", gap: 1, alignItems: "center" }}
      >
        <Typography variant="body2" color="text.secondary" sx={{ mr: 0.5 }}>
          {t("dateRange.quickSet")}
        </Typography>
        <Button
          size="small"
          variant="outlined"
          onClick={() => onStartDateChange(toDatetimeLocal(new Date()))}
        >
          {t("dateRange.startNow")}
        </Button>
        <ButtonGroup size="small" variant="outlined">
          {DATE_DURATION_PRESETS.map((preset) => (
            <Button key={preset.id} onClick={() => applyPreset(preset)}>
              {t(
                `dateRange.${PRESET_LABEL_KEYS[preset.id]}` as "dateRange.preset1m",
              )}
            </Button>
          ))}
        </ButtonGroup>
      </Box>
      <Typography variant="caption" color="text.secondary">
        {t("dateRange.presetHint")}
      </Typography>
      <Box sx={{ display: "flex", gap: 2 }}>
        <TextField
          label={t("dateRange.startTime")}
          type="datetime-local"
          value={startDate}
          onChange={(e) => onStartDateChange(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          fullWidth
        />
        <TextField
          label={t("dateRange.endTime")}
          type="datetime-local"
          value={endDate}
          onChange={(e) => onEndDateChange(e.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
          fullWidth
        />
      </Box>
    </Box>
  );
}
