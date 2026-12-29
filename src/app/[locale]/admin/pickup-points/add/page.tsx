"use client";

import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import { adminHref } from "@/lib/admin/adminPaths";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Alert } from "@mui/material";
import { useTranslations } from "next-intl";

import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import PickupPointForm, {
  EMPTY_PICKUP_POINT_FORM,
  type PickupPointFormValues,
} from "@/components/admin/pickup/PickupPointForm";
import { saveGen3PickupPoint } from "@/lib/pickup/gen3Pickup";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

export default function AddPickupPointPage() {
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const [values, setValues] = useState<PickupPointFormValues>(
    EMPTY_PICKUP_POINT_FORM,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saveSuccess) return;
    const missing: string[] = [];
    if (!values.name.trim()) missing.push(t("pickup.fieldName"));
    if (!values.country) missing.push(t("pickup.fieldCountry"));
    if (!values.addressLine1.trim())
      missing.push(t("pickup.fieldAddressLine1"));
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }
    setLoading(true);
    startNavigationProgress({ hold: true });
    setError("");
    try {
      await saveGen3PickupPoint({
        name: values.name.trim(),
        code: values.code.trim() || undefined,
        phone: values.phone.trim() || undefined,
        country: values.country,
        province: values.province.trim() || undefined,
        city: values.city.trim() || undefined,
        district: values.district.trim() || undefined,
        addressLine1: values.addressLine1.trim(),
        addressLine2: values.addressLine2.trim() || undefined,
        postalCode: values.postalCode.trim() || undefined,
        businessHours: values.businessHours.trim() || undefined,
        instructions: values.instructions.trim() || undefined,
        isActive: values.isActive,
        sortOrder: values.sortOrder,
      });
      setSaveSuccess(true);
    } catch (err) {
      console.error(err);
      setError(t("pickup.saveFailed"));
    } finally {
      setLoading(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("pickup.addTitle")} />
      {missingFieldsDialog}
      <AdminSuccessDialog
        open={saveSuccess}
        message={t("pickup.saveSuccess")}
        onConfirm={() => {
          router.push(adminHref(locale, "/admin/pickup-points"));
        }}
      />
      {error ? (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError("")}>
          {error}
        </Alert>
      ) : null}
      <PickupPointForm
        values={values}
        loading={loading || saveSuccess}
        submitLabel={t("common.save")}
        onChange={setValues}
        onSubmit={handleSubmit}
        onCancel={() => router.push(adminHref(locale, "/admin/pickup-points"))}
      />
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
