"use client";

import { useState, useEffect } from "react";
import { useTranslations, useLocale } from "next-intl";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  FormControlLabel,
  Checkbox,
} from "@mui/material";
import type { AddressValues, SavedAddress } from "@/lib/address/gen3Addresses";
import { getCountryOptionsWithTranslation } from "../../config/countries";
import { useAllowedShippingCountries } from "@/hooks/useAllowedShippingCountries";
import AddressFieldsGrid from "@/components/profile/AddressFieldsGrid";
import {
  EMPTY_ADDRESS_FORM,
  trimAddressForm,
  validateAddressForm,
  type AddressFieldErrors,
  type AddressFormField,
} from "@/lib/address/validateAddressForm";
import { coerceAddressCountry } from "@/lib/shipping/pickDefaultShippingCountry";
import { localeToLang } from "@/i18n/localeRegistry";

interface AddressDialogProps {
  open: boolean;
  onClose: () => void;
  address?: SavedAddress | null;
  onSave?: (id: string | null, values: AddressValues) => Promise<void>;
  userId: string | null;
  /** When true (e.g. first address), default shipping/billing checkboxes start checked. */
  preferDefaults?: boolean;
}

const EMPTY: typeof EMPTY_ADDRESS_FORM & {
  isDefaultShipping: boolean;
  isDefaultBilling: boolean;
} = {
  ...EMPTY_ADDRESS_FORM,
  isDefaultShipping: false,
  isDefaultBilling: false,
};

export default function AddressDialog({
  open,
  onClose,
  address,
  userId,
  onSave,
  preferDefaults = false,
}: AddressDialogProps) {
  const t = useTranslations("frontend");
  const locale = useLocale();
  const lang = localeToLang(locale);
  const { allowedCodes, loading: countriesLoading } =
    useAllowedShippingCountries();
  const effectiveAllowedCodes = countriesLoading ? null : allowedCodes;
  const extraCountryCodes =
    address?.country &&
    effectiveAllowedCodes &&
    !effectiveAllowedCodes.includes(address.country)
      ? [address.country]
      : [];
  const countryOptions = getCountryOptionsWithTranslation(
    lang,
    effectiveAllowedCodes,
    extraCountryCodes,
  );
  const [formData, setFormData] = useState(EMPTY);
  const [errors, setErrors] = useState<AddressFieldErrors>({});
  const [attempted, setAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const allowedCountryCodes = countriesLoading
    ? undefined
    : countryOptions.map((option) => option.value);

  const validate = (values: typeof formData) =>
    validateAddressForm(values, { allowedCountryCodes });

  useEffect(() => {
    if (!open) return;
    setAttempted(false);
    setErrors({});
    setSubmitting(false);
    setFormData(() => {
      const base = address
        ? {
            firstName: address.firstName || "",
            lastName: address.lastName || "",
            phoneNumber: address.phoneNumber || "",
            country: address.country || "",
            province: address.province || "",
            city: address.city || "",
            district: address.district || "",
            addressLine1: address.addressLine1 || "",
            addressLine2: address.addressLine2 || "",
            postalCode: address.postalCode || "",
            isDefaultShipping: address.isDefaultShipping || false,
            isDefaultBilling: address.isDefaultBilling || false,
            label: address.label || "",
          }
        : {
            ...EMPTY,
            isDefaultShipping: preferDefaults,
            isDefaultBilling: preferDefaults,
          };
      if (countriesLoading || !allowedCodes?.length) return base;
      return {
        ...base,
        country: coerceAddressCountry(base.country, allowedCodes, {
          preserveIfUnknown: Boolean(address),
        }),
      };
    });
    // Allowlist is applied below when it arrives so typed fields are not reset.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- seed on open/address only
  }, [address, open, preferDefaults]);

  useEffect(() => {
    if (!open || countriesLoading || !allowedCodes?.length) return;
    setFormData((prev) => {
      const nextCountry = coerceAddressCountry(prev.country, allowedCodes, {
        preserveIfUnknown: Boolean(address),
      });
      if (nextCountry === prev.country) return prev;
      return { ...prev, country: nextCountry };
    });
  }, [open, countriesLoading, allowedCodes, address]);

  const set = (key: string, value: unknown) => {
    setFormData((prev) => {
      const next = { ...prev, [key]: value };
      if (attempted) setErrors(validate(next));
      return next;
    });
  };

  const handleSubmit = async () => {
    if (!userId || submitting) return;
    setAttempted(true);
    const nextErrors = validate(formData);
    setErrors(nextErrors);
    const firstError = (Object.keys(nextErrors) as AddressFormField[]).find(
      (field) => nextErrors[field],
    );
    if (firstError) {
      document.getElementById(`addr-${firstError}`)?.focus();
      return;
    }

    const trimmed = trimAddressForm(formData);
    setSubmitting(true);
    try {
      const payload = {
        ...trimmed,
        isDefaultShipping: formData.isDefaultShipping,
        isDefaultBilling: formData.isDefaultBilling,
      };
      if (!onSave) throw new Error("Address save is unavailable");
      await onSave(address?.id ?? null, payload);
      onClose();
    } catch (e) {
      console.error(e);
      alert(t("shared.fault"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="sm"
      fullWidth
      className="zivo-sheet zivo-sheet--hearth zivo-sheet--tight zivo-persona-sheetform-sheet zivo-persona-sheetform-sheet--tight"
      slotProps={{
        paper: {
          sx: { maxHeight: { xs: "85vh", sm: "90vh" } },
        },
      }}
    >
      <DialogTitle>
        {address ? t("persona.reviseLocus") : t("persona.putLocus")}
      </DialogTitle>
      <DialogContent className="zivo-persona-sheetform-sheet-matter">
        <AddressFieldsGrid
          idPrefix="addr"
          values={formData}
          errors={errors}
          onChange={(next) => {
            setFormData((prev) => {
              const merged = { ...prev, ...next };
              if (attempted) setErrors(validate(merged));
              return merged;
            });
          }}
        />
        <div className="zivo-persona-sheetform-ticks">
          <FormControlLabel
            control={
              <Checkbox
                checked={formData.isDefaultShipping}
                onChange={(e) => set("isDefaultShipping", e.target.checked)}
              />
            }
            label={t("persona.assignLikeStdFreight")}
          />
          <FormControlLabel
            control={
              <Checkbox
                checked={formData.isDefaultBilling}
                onChange={(e) => set("isDefaultBilling", e.target.checked)}
              />
            }
            label={t("persona.assignLikeStdInvoice")}
          />
        </div>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} className="zivo-persona-sheetform-abort">
          {t("shared.dismiss")}
        </Button>
        <Button
          variant="contained"
          onClick={handleSubmit}
          disabled={!userId || submitting}
          className="zivo-persona-sheetform-sendoff"
        >
          {t("shared.keep")}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
