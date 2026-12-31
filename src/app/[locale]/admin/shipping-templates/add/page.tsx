"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter, useParams } from "next/navigation";

import { useState } from "react";
import {
  Box,
  TextField,
  Button,
  FormControlLabel,
  Switch,
  MenuItem,
} from "@mui/material";

import { saveGen3ShippingTemplate } from "@/lib/shipping/gen3Shipping";
import RegionConfigForm from "@/components/admin/shipping/RegionConfigForm";
import ShippingTemplatePresetPicker from "@/components/admin/shipping/ShippingTemplatePresetPicker";
import ShippingTemplateTips from "@/components/admin/shipping/ShippingTemplateTips";
import {
  createEmptyShippingTemplateForm,
  type RegionConfig,
  type ShippingOption,
  type ShippingTemplateFormState,
} from "@/config/shippingTemplatePresets";
import { fetchConfiguredAllowedShippingCountries } from "@/lib/shipping/fetchAllowedShippingCountries";
import { validateShippingTemplateRegions } from "@/lib/shipping/validateShippingTemplateRegions";
import { useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminAccordionSection from "@/components/admin/AdminAccordionSection";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

const INITIAL_FORM = createEmptyShippingTemplateForm();

export default function AddShippingTemplate() {
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const [presetId, setPresetId] = useState("");
  const [name, setName] = useState(INITIAL_FORM.name);
  const [description, setDescription] = useState(INITIAL_FORM.description);
  const [type, setType] = useState(INITIAL_FORM.type);
  const [isActive, setIsActive] = useState(INITIAL_FORM.isActive);
  const [regions, setRegions] = useState<RegionConfig[]>(INITIAL_FORM.regions);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const applyFormState = (form: ShippingTemplateFormState) => {
    setName(form.name);
    setDescription(form.description);
    setType(form.type);
    setIsActive(form.isActive);
    setRegions(
      form.regions.map((region) => ({
        country: region.country,
        options: region.options.map((option) => ({ ...option })),
      })),
    );
  };

  const resetForm = () => {
    applyFormState(createEmptyShippingTemplateForm());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messageSuccess) return;
    const missing: string[] = [];
    if (!name.trim()) missing.push(t("shipping.templateName"));

    setLoading(true);
    startNavigationProgress({ hold: true });
    try {
      const configuredAllowed = await fetchConfiguredAllowedShippingCountries();
      const regionError = validateShippingTemplateRegions(
        regions,
        configuredAllowed,
      );
      if (regionError) missing.push(regionError);
      if (missing.length > 0) {
        setMissingFields(missing);
        return;
      }

      const config: Record<string, { options: ShippingOption[] }> = {};
      regions.forEach((region) => {
        config[region.country] = {
          options: region.options,
        };
      });

      await saveGen3ShippingTemplate({
        name,
        description: description || undefined,
        type,
        config,
        isActive,
      });

      setMessage(t("shipping.addSuccess"));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to create shipping template:", error);
      setMessage(t("shipping.createFailed"));
      setMessageSuccess(false);
    } finally {
      setLoading(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("shipping.addTemplate")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          router.push(adminHref(locale, "/admin/shipping-templates"));
        }}
      />

      {message && !messageSuccess && (
        <AdminErrorDialog message={message} onClose={() => setMessage("")} />
      )}

      <Box
        component="form"
        className="admin-form"
        noValidate
        onSubmit={handleSubmit}
      >
        <ShippingTemplateTips />

        <AdminAccordionSection
          title={t("shipping.basicInfoSection")}
          defaultExpanded
        >
          <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
            <ShippingTemplatePresetPicker
              value={presetId}
              onChange={setPresetId}
              onClear={resetForm}
              onApply={(preset) => {
                applyFormState({
                  ...createEmptyShippingTemplateForm(),
                  name: preset.name,
                  description: preset.description,
                  type: preset.type,
                  regions: preset.regions,
                });
              }}
            />
            <TextField
              label={t("shipping.templateName")}
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              fullWidth
              size="small"
              helperText={t("shipping.templateNameHint")}
            />

            <TextField
              label={t("shipping.templateDescription")}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              multiline
              rows={2}
              fullWidth
              size="small"
            />

            <TextField
              label={t("shipping.billingType")}
              value={type}
              onChange={(e) =>
                setType(e.target.value as ShippingTemplateFormState["type"])
              }
              select
              fullWidth
              size="small"
            >
              <MenuItem value="quantity_based">
                {t("shipping.typeQuantity")}
              </MenuItem>
              <MenuItem value="weight">{t("shipping.typeWeight")}</MenuItem>
              <MenuItem value="fixed">{t("shipping.typeFixed")}</MenuItem>
            </TextField>

            <FormControlLabel
              control={
                <Switch
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                />
              }
              label={t("shipping.activeStatus")}
            />
          </Box>
        </AdminAccordionSection>

        <AdminAccordionSection
          title={t("shipping.regionConfigTitle")}
          defaultExpanded
        >
          <RegionConfigForm regions={regions} onChange={setRegions} />
        </AdminAccordionSection>

        <Box className="admin-form-actions">
          <Button
            type="submit"
            variant="contained"
            disabled={loading || messageSuccess}
          >
            {loading ? t("brands.adding") : t("shipping.add")}
          </Button>
          <Button
            type="button"
            variant="outlined"
            onClick={() =>
              router.push(adminHref(locale, "/admin/shipping-templates"))
            }
          >
            {t("common.cancel")}
          </Button>
        </Box>
      </Box>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
