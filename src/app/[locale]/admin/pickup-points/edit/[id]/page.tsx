"use client";

import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import { adminHref } from "@/lib/admin/adminPaths";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Alert } from "@mui/material";
import { useTranslations } from "next-intl";

import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import PickupPointForm, {
  EMPTY_PICKUP_POINT_FORM,
  type PickupPointFormValues,
} from "@/components/admin/pickup/PickupPointForm";
import {
  getGen3PickupPoint,
  saveGen3PickupPoint,
} from "@/lib/pickup/gen3Pickup";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

export default function EditPickupPointPage() {
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const id = params?.id as string;

  const [values, setValues] = useState<PickupPointFormValues>(
    EMPTY_PICKUP_POINT_FORM,
  );
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [error, setError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      try {
        const point = await getGen3PickupPoint(id);
        if (cancelled) return;
        if (!point) {
          setError(t("pickup.notFound"));
          return;
        }
        setValues({
          name: point.name || "",
          code: point.code || "",
          phone: point.phone || "",
          country: point.country || "",
          province: point.province || "",
          city: point.city || "",
          district: point.district || "",
          addressLine1: point.addressLine1 || "",
          addressLine2: point.addressLine2 || "",
          postalCode: point.postalCode || "",
          businessHours: point.businessHours || "",
          instructions: point.instructions || "",
          isActive: point.isActive !== false,
          sortOrder: point.sortOrder ?? 0,
        });
      } catch (err) {
        console.error(err);
        if (!cancelled) setError(t("pickup.loadFailed"));
      } finally {
        if (!cancelled) setPageLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, t]);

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
      await saveGen3PickupPoint(
        {
          name: values.name.trim(),
          code: values.code.trim() || null,
          phone: values.phone.trim() || null,
          country: values.country,
          province: values.province.trim() || null,
          city: values.city.trim() || null,
          district: values.district.trim() || null,
          addressLine1: values.addressLine1.trim(),
          addressLine2: values.addressLine2.trim() || null,
          postalCode: values.postalCode.trim() || null,
          businessHours: values.businessHours.trim() || null,
          instructions: values.instructions.trim() || null,
          isActive: values.isActive,
          sortOrder: values.sortOrder,
        },
        id,
      );
      setSaveSuccess(true);
    } catch (err) {
      console.error(err);
      setError(t("pickup.saveFailed"));
    } finally {
      setLoading(false);
      completeNavigationProgress();
    }
  };

  if (pageLoading) {
    return (
      <AdminPage maxWidth="lg">
        <AdminLoading />
      </AdminPage>
    );
  }

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("pickup.editTitle")} />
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
