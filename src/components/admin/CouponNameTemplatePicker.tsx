"use client";

import { FormControl, InputLabel, MenuItem, Select } from "@mui/material";
import { useTranslations } from "next-intl";
import {
  COUPON_NAME_TEMPLATES,
  getCouponNameTemplate,
} from "@/config/couponNameTemplates";

interface CouponNameTemplatePickerProps {
  value: string;
  onChange: (templateId: string) => void;
  onApply: (names: Record<string, string>) => void;
}

export default function CouponNameTemplatePicker({
  value,
  onChange,
  onApply,
}: CouponNameTemplatePickerProps) {
  const t = useTranslations("admin");

  const handleSelect = (templateId: string) => {
    onChange(templateId);
    const template = getCouponNameTemplate(templateId);
    if (template) {
      onApply({ ...template.names });
    }
  };

  return (
    <FormControl fullWidth size="small">
      <InputLabel id="coupon-name-template-label">
        {t("marketing.couponNameTemplateLabel")}
      </InputLabel>
      <Select
        labelId="coupon-name-template-label"
        label={t("marketing.couponNameTemplateLabel")}
        value={value}
        onChange={(e) => handleSelect(e.target.value)}
      >
        <MenuItem value="">
          <em>{t("common.noTemplateManual")}</em>
        </MenuItem>
        {COUPON_NAME_TEMPLATES.map((template) => (
          <MenuItem key={template.id} value={template.id}>
            {t(`marketing.couponTemplates.${template.id}`)}
          </MenuItem>
        ))}
      </Select>
    </FormControl>
  );
}
