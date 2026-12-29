"use client";

import { Fragment } from "react";
import { TextField, MenuItem } from "@mui/material";
import { useLocale, useTranslations } from "next-intl";
import { getCountryOptionsWithTranslation } from "@/config/countries";
import { useAllowedShippingCountries } from "@/hooks/useAllowedShippingCountries";
import { localeToLang } from "@/i18n/localeRegistry";
import {
  ADDRESS_FIELD_MAX,
  type AddressFieldError,
  type AddressFieldErrors,
  type AddressFormField,
  type AddressFormValues,
} from "@/lib/address/validateAddressForm";

const FIELD_ORDER: Array<{
  key: AddressFormField;
  labelKey: string;
  required?: boolean;
  fullWidth?: boolean;
}> = [
  { key: "firstName", labelKey: "persona.leadTitletext", required: true },
  { key: "lastName", labelKey: "persona.finalTitletext", required: true },
  { key: "phoneNumber", labelKey: "persona.telSerial", required: true },
  {
    key: "addressLine1",
    labelKey: "persona.locusRowOne",
    required: true,
    fullWidth: true,
  },
  { key: "addressLine2", labelKey: "persona.locusRowTwo", fullWidth: true },
  { key: "district", labelKey: "persona.ward" },
  { key: "city", labelKey: "persona.town", required: true },
  { key: "province", labelKey: "persona.state" },
  { key: "postalCode", labelKey: "persona.zipToken" },
];

type AddressFieldsGridProps = {
  idPrefix: string;
  values: AddressFormValues;
  onChange: (next: AddressFormValues) => void;
  errors?: AddressFieldErrors;
  showLabel?: boolean;
};

export default function AddressFieldsGrid({
  idPrefix,
  values,
  onChange,
  errors = {},
  showLabel = true,
}: AddressFieldsGridProps) {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const lang = localeToLang(locale);
  const { allowedCodes, loading: countriesLoading } =
    useAllowedShippingCountries();
  const effectiveAllowedCodes = countriesLoading ? null : allowedCodes;
  const extraCountryCodes =
    values.country &&
    effectiveAllowedCodes &&
    !effectiveAllowedCodes.includes(values.country)
      ? [values.country]
      : [];
  const countryOptions = getCountryOptionsWithTranslation(
    lang,
    effectiveAllowedCodes,
    extraCountryCodes,
  );

  const set = (key: AddressFormField, value: string) => {
    onChange({ ...values, [key]: value });
  };

  const errorText = (
    field: AddressFormField,
    code: AddressFieldError | undefined,
  ) => {
    if (!code) return undefined;
    if (code === "required") return t("persona.slotNeeded");
    if (code === "phone") return t("persona.telBad");
    if (code === "postal") return t("persona.zipBad");
    return t("persona.slotOverlyLengthy", { max: ADDRESS_FIELD_MAX[field] });
  };

  const renderField = (
    key: AddressFormField,
    labelKey: string,
    required = false,
    fullWidth = false,
  ) => (
    <div
      className={`zivo-persona-sheetform-slot${fullWidth ? " zivo-persona-sheetform-slot--entire" : ""}`}
    >
      <label
        className={`zivo-persona-sheetform-caption${required ? " zivo-persona-sheetform-caption-needed" : ""}`}
        htmlFor={`${idPrefix}-${key}`}
      >
        {t(labelKey as "persona.leadTitletext")}
      </label>
      <TextField
        id={`${idPrefix}-${key}`}
        fullWidth
        value={values[key]}
        onChange={(e) => set(key, e.target.value)}
        size="small"
        error={Boolean(errors[key])}
        helperText={errorText(key, errors[key])}
        slotProps={{
          htmlInput: { maxLength: ADDRESS_FIELD_MAX[key] },
        }}
      />
    </div>
  );

  return (
    <div className="zivo-persona-sheetform-mesh">
      {FIELD_ORDER.map((field) => (
        <Fragment key={field.key}>
          {renderField(
            field.key,
            field.labelKey,
            field.required,
            field.fullWidth,
          )}
        </Fragment>
      ))}
      <div className="zivo-persona-sheetform-slot">
        <label
          className="zivo-persona-sheetform-caption zivo-persona-sheetform-caption-needed"
          htmlFor={`${idPrefix}-country`}
        >
          {t("persona.region")}
        </label>
        <TextField
          id={`${idPrefix}-country`}
          fullWidth
          select
          value={values.country}
          onChange={(e) => set("country", e.target.value)}
          size="small"
          disabled={countriesLoading}
          error={Boolean(errors.country)}
          helperText={errorText("country", errors.country)}
          slotProps={{
            select: { displayEmpty: true },
          }}
        >
          {values.country ? null : <MenuItem value="" />}
          {countryOptions.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
      </div>
      {showLabel ? renderField("label", "persona.locusCaption") : null}
    </div>
  );
}
