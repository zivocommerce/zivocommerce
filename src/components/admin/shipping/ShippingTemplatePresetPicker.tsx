"use client";

import {
  Box,
  Button,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
} from "@mui/material";
import { useTranslations } from "next-intl";
import {
  getShippingTemplatePreset,
  SHIPPING_TEMPLATE_PRESETS,
  type RegionConfig,
  type ShippingTemplatePreset,
} from "@/config/shippingTemplatePresets";

export type ShippingTemplatePresetApply = Pick<
  ShippingTemplatePreset,
  "name" | "description" | "type" | "regions"
>;

interface ShippingTemplatePresetPickerProps {
  value: string;
  onChange: (presetId: string) => void;
  onApply: (preset: ShippingTemplatePresetApply) => void;
  onClear: () => void;
}

function cloneRegions(regions: RegionConfig[]): RegionConfig[] {
  return regions.map((region) => ({
    country: region.country,
    options: region.options.map((option) => ({ ...option })),
  }));
}

export default function ShippingTemplatePresetPicker({
  value,
  onChange,
  onApply,
  onClear,
}: ShippingTemplatePresetPickerProps) {
  const t = useTranslations("admin");

  const handleClear = () => {
    onChange("");
    onClear();
  };

  const handleSelect = (presetId: string) => {
    onChange(presetId);
    if (!presetId) {
      onClear();
      return;
    }
    const preset = getShippingTemplatePreset(presetId);
    if (preset) {
      onApply({
        name: preset.name,
        description: preset.description,
        type: preset.type,
        regions: cloneRegions(preset.regions),
      });
    }
  };

  return (
    <Box sx={{ display: "flex", gap: 1, alignItems: "flex-start" }}>
      <FormControl fullWidth size="small">
        <InputLabel id="shipping-template-preset-label">
          {t("shipping.presetLabel")}
        </InputLabel>
        <Select
          labelId="shipping-template-preset-label"
          label={t("shipping.presetLabel")}
          value={value}
          onChange={(e) => handleSelect(e.target.value)}
        >
          <MenuItem value="">
            <em>{t("common.noTemplateManual")}</em>
          </MenuItem>
          {SHIPPING_TEMPLATE_PRESETS.map((preset) => (
            <MenuItem key={preset.id} value={preset.id}>
              {t(`shipping.presetOptions.${preset.id}.label`)}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      <Button
        variant="outlined"
        onClick={handleClear}
        sx={{ whiteSpace: "nowrap", mt: 0.25 }}
      >
        {t("shipping.clearForm")}
      </Button>
    </Box>
  );
}
