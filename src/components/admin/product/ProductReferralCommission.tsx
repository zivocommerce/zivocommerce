"use client";

import {
  Box,
  FormControlLabel,
  Switch,
  TextField,
  Typography,
} from "@mui/material";
import { useTranslations } from "next-intl";

interface ProductReferralCommissionProps {
  useGlobalRate: boolean;
  setUseGlobalRate: (value: boolean) => void;
  ratePercent: string;
  setRatePercent: (value: string) => void;
  excluded: boolean;
  setExcluded: (value: boolean) => void;
}

export default function ProductReferralCommission({
  useGlobalRate,
  setUseGlobalRate,
  ratePercent,
  setRatePercent,
  excluded,
  setExcluded,
}: ProductReferralCommissionProps) {
  const t = useTranslations("admin");

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Typography variant="body2" color="text.secondary">
        {t("products.referralCommissionDesc")}
      </Typography>

      <FormControlLabel
        control={
          <Switch
            checked={excluded}
            onChange={(e) => setExcluded(e.target.checked)}
          />
        }
        label={t("products.excludeReferral")}
      />

      {!excluded && (
        <>
          <FormControlLabel
            control={
              <Switch
                checked={useGlobalRate}
                onChange={(e) => setUseGlobalRate(e.target.checked)}
              />
            }
            label={t("products.useGlobalRate")}
          />

          {!useGlobalRate && (
            <TextField
              label={t("products.productRatePercent")}
              type="number"
              value={ratePercent}
              onChange={(e) => setRatePercent(e.target.value)}
              sx={{ maxWidth: 220 }}
              helperText={t("products.productRateHelper")}
            />
          )}
        </>
      )}
    </Box>
  );
}
