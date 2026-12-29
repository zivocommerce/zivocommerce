"use client";

import { Box, TextField } from "@mui/material";
import { useTranslations } from "next-intl";

interface ProductShippingProps {
  weight: string;
  setWeight: (weight: string) => void;
  length: string;
  setLength: (length: string) => void;
  width: string;
  setWidth: (width: string) => void;
  height: string;
  setHeight: (height: string) => void;
}

export default function ProductShipping({
  weight,
  setWeight,
  length,
  setLength,
  width,
  setWidth,
  height,
  setHeight,
}: ProductShippingProps) {
  const t = useTranslations("admin");

  return (
    <Box sx={{ display: "flex", gap: 2 }}>
      <TextField
        label={t("products.weightKg")}
        type="number"
        value={weight}
        onChange={(e) => setWeight(e.target.value)}
        fullWidth
        slotProps={{ htmlInput: { step: "0.01", min: "0" } }}
      />
      <TextField
        label={t("products.lengthCm")}
        type="number"
        value={length}
        onChange={(e) => setLength(e.target.value)}
        fullWidth
        slotProps={{ htmlInput: { step: "0.1", min: "0" } }}
      />
      <TextField
        label={t("products.widthCm")}
        type="number"
        value={width}
        onChange={(e) => setWidth(e.target.value)}
        fullWidth
        slotProps={{ htmlInput: { step: "0.1", min: "0" } }}
      />
      <TextField
        label={t("products.heightCm")}
        type="number"
        value={height}
        onChange={(e) => setHeight(e.target.value)}
        fullWidth
        slotProps={{ htmlInput: { step: "0.1", min: "0" } }}
      />
    </Box>
  );
}
