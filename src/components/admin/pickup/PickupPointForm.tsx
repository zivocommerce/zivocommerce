"use client";

import { useEffect, useRef } from "react";
import {
  Alert,
  Box,
  Button,
  FormControlLabel,
  MenuItem,
  Switch,
  TextField,
} from "@mui/material";
import AdminFormSection from "@/components/admin/AdminFormSection";
import { useLocale, useTranslations } from "next-intl";
import { getCountryOptionsForAdmin } from "@/config/countries";
import { useAllowedShippingCountries } from "@/hooks/useAllowedShippingCountries";
import {
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
  type AdminUiLang,
} from "@/lib/admin/adminUiLocale";
import { coerceAddressCountry } from "@/lib/shipping/pickDefaultShippingCountry";

export type PickupPointFormValues = {
  name: string;
  code: string;
  phone: string;
  country: string;
  province: string;
  city: string;
  district: string;
  addressLine1: string;
  addressLine2: string;
  postalCode: string;
  businessHours: string;
  instructions: string;
  isActive: boolean;
  sortOrder: number;
};

interface PickupPointFormProps {
  values: PickupPointFormValues;
  loading?: boolean;
  submitLabel: string;
  onChange: (values: PickupPointFormValues) => void;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

export const EMPTY_PICKUP_POINT_FORM: PickupPointFormValues = {
  name: "",
  code: "",
  phone: "",
  country: "",
  province: "",
  city: "",
  district: "",
  addressLine1: "",
  addressLine2: "",
  postalCode: "",
  businessHours: "",
  instructions: "",
  isActive: true,
  sortOrder: 0,
};

export default function PickupPointForm({
  values,
  loading,
  submitLabel,
  onChange,
  onSubmit,
  onCancel,
}: PickupPointFormProps) {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const { allowedCodes, loading: countriesLoading } =
    useAllowedShippingCountries();
  const extraCountryCodes =
    values.country && allowedCodes && !allowedCodes.includes(values.country)
      ? [values.country]
      : [];
  const countryOptions = countriesLoading
    ? getCountryOptionsForAdmin(null, extraCountryCodes, adminLang)
    : getCountryOptionsForAdmin(allowedCodes, extraCountryCodes, adminLang);

  const valuesRef = useRef(values);
  valuesRef.current = values;

  useEffect(() => {
    if (countriesLoading || !allowedCodes?.length) return;
    const current = valuesRef.current;
    const nextCountry = coerceAddressCountry(current.country, allowedCodes, {
      preserveIfUnknown: Boolean(current.addressLine1.trim()),
    });
    if (nextCountry === current.country) return;
    onChange({ ...current, country: nextCountry });
  }, [allowedCodes, countriesLoading, onChange]);

  const set =
    <K extends keyof PickupPointFormValues>(key: K) =>
    (value: PickupPointFormValues[K]) =>
      onChange({ ...values, [key]: value });

  return (
    <Box component="form" className="admin-form" noValidate onSubmit={onSubmit}>
      <Alert severity="info">{t("pickup.multilangHint")}</Alert>

      <AdminFormSection title={t("pickup.sectionBasic")}>
        <TextField
          label={t("pickup.fieldName")}
          value={values.name}
          onChange={(e) => set("name")(e.target.value)}
          required
          fullWidth
        />
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" },
            gap: 2,
          }}
        >
          <TextField
            label={t("pickup.fieldCode")}
            value={values.code}
            onChange={(e) => set("code")(e.target.value)}
            fullWidth
          />
          <TextField
            label={t("pickup.fieldPhone")}
            value={values.phone}
            onChange={(e) => set("phone")(e.target.value)}
            fullWidth
          />
          <TextField
            label={t("pickup.fieldSortOrder")}
            type="number"
            value={values.sortOrder}
            onChange={(e) => set("sortOrder")(Number(e.target.value) || 0)}
            fullWidth
          />
        </Box>
        <FormControlLabel
          control={
            <Switch
              checked={values.isActive}
              onChange={(e) => set("isActive")(e.target.checked)}
            />
          }
          label={t("common.enabled")}
        />
      </AdminFormSection>

      <AdminFormSection title={t("pickup.sectionAddress")}>
        <TextField
          select
          label={t("pickup.fieldCountry")}
          value={values.country}
          onChange={(e) => set("country")(e.target.value)}
          required
          fullWidth
          slotProps={{
            select: { displayEmpty: true },
          }}
          disabled={countriesLoading}
        >
          {values.country ? null : <MenuItem value="" />}
          {countryOptions.map((country) => (
            <MenuItem key={country.value} value={country.value}>
              {country.label}
            </MenuItem>
          ))}
        </TextField>
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "1fr 1fr 1fr" },
            gap: 2,
          }}
        >
          <TextField
            label={t("pickup.fieldProvince")}
            value={values.province}
            onChange={(e) => set("province")(e.target.value)}
            fullWidth
          />
          <TextField
            label={t("pickup.fieldCity")}
            value={values.city}
            onChange={(e) => set("city")(e.target.value)}
            fullWidth
          />
          <TextField
            label={t("pickup.fieldDistrict")}
            value={values.district}
            onChange={(e) => set("district")(e.target.value)}
            fullWidth
          />
        </Box>
        <TextField
          label={t("pickup.fieldAddressLine1")}
          value={values.addressLine1}
          onChange={(e) => set("addressLine1")(e.target.value)}
          required
          fullWidth
        />
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "2fr 1fr" },
            gap: 2,
          }}
        >
          <TextField
            label={t("pickup.fieldAddressLine2")}
            value={values.addressLine2}
            onChange={(e) => set("addressLine2")(e.target.value)}
            fullWidth
          />
          <TextField
            label={t("pickup.fieldPostalCode")}
            value={values.postalCode}
            onChange={(e) => set("postalCode")(e.target.value)}
            fullWidth
          />
        </Box>
      </AdminFormSection>

      <AdminFormSection title={t("pickup.sectionPickupInfo")}>
        <TextField
          label={t("pickup.fieldBusinessHours")}
          value={values.businessHours}
          onChange={(e) => set("businessHours")(e.target.value)}
          fullWidth
          helperText={t("pickup.businessHoursHint")}
        />
        <TextField
          label={t("pickup.fieldInstructions")}
          value={values.instructions}
          onChange={(e) => set("instructions")(e.target.value)}
          fullWidth
          multiline
          minRows={3}
        />
      </AdminFormSection>

      <Box className="admin-form-actions">
        <Button type="submit" variant="contained" disabled={loading}>
          {submitLabel}
        </Button>
        <Button
          type="button"
          variant="outlined"
          onClick={onCancel}
          disabled={loading}
        >
          {t("common.cancel")}
        </Button>
      </Box>
    </Box>
  );
}
