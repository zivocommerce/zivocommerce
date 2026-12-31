"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter, useParams } from "next/navigation";

import { useState, useEffect } from "react";
import {
  Box,
  TextField,
  Button,
  FormControlLabel,
  Switch,
  MenuItem,
} from "@mui/material";

import LinkedVariantsTable from "@/components/admin/shipping/LinkedVariantsTable";
import BatchAssignDialog from "@/components/admin/shipping/BatchAssignDialog";
import RegionConfigForm from "@/components/admin/shipping/RegionConfigForm";
import ShippingTemplateTips from "@/components/admin/shipping/ShippingTemplateTips";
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

import {
  type AdminTaxonomyOption,
  listAdminProductIndex,
  getAdminTaxonomyOptions,
} from "@/lib/admin/gen3Products";
import {
  assignGen3ShippingTemplate,
  getGen3ShippingTemplate,
  listGen3ShippingTemplates,
  listGen3ShippingVariants,
  saveGen3ShippingTemplate,
  type ShippingTemplate,
  type ShippingVariant,
} from "@/lib/shipping/gen3Shipping";

type Product = Awaited<ReturnType<typeof listAdminProductIndex>>[number];

interface ShippingOption {
  name: string;
  basePrice: number;
  freeShippingQty: number | null;
  freeShippingAmount: number | null;
  perItemPrice: number;
  estimatedDays: number;
}

interface RegionConfig {
  country: string;
  options: ShippingOption[];
}

export default function EditShippingTemplate() {
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const id = params?.id as string;
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("quantity_based");
  const [isActive, setIsActive] = useState(true);
  const [regions, setRegions] = useState<RegionConfig[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const [leaveAfterSuccess, setLeaveAfterSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();
  const [linkedVariants, setLinkedVariants] = useState<ShippingVariant[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [allVariants, setAllVariants] = useState<ShippingVariant[]>([]);
  const [selectedVariants, setSelectedVariants] = useState<Set<string>>(
    new Set(),
  );
  const [products, setProducts] = useState<Map<string, Product>>(new Map());
  const [templates, setTemplates] = useState<Map<string, ShippingTemplate>>(
    new Map(),
  );
  const [brands, setBrands] = useState<Map<string, AdminTaxonomyOption>>(
    new Map(),
  );

  useEffect(() => {
    fetchTemplate();
    fetchLinkedVariants();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const fetchTemplate = async () => {
    try {
      const data = await getGen3ShippingTemplate(id!);
      if (data) {
        setName(data.name);
        setDescription(data.description || "");
        setType(data.type);
        setIsActive(data.isActive ?? true);

        const config = data.config as Record<string, any>;
        const regionList: RegionConfig[] = Object.entries(config).map(
          ([country, data]) => ({
            country,
            options: data.options || [
              {
                name: t("shipping.defaultCarrierName"),
                basePrice: data.basePrice || 0,
                freeShippingQty: data.freeShippingQty || null,
                freeShippingAmount: data.freeShippingAmount || null,
                perItemPrice: data.perItemPrice || 0,
                estimatedDays: data.estimatedDays || 7,
              },
            ],
          }),
        );
        setRegions(regionList);
      }
    } catch (error) {
      console.error("Failed to load shipping template:", error);
    }
  };

  const fetchLinkedVariants = async () => {
    try {
      const data = await listGen3ShippingVariants(id);
      setLinkedVariants(data);

      const productSlugs = new Set(data.map((v) => v.productSlug));
      const allProducts = await listAdminProductIndex();
      const productMap = new Map<string, Product>();
      for (const product of allProducts) {
        if (productSlugs.has(product.slug)) {
          productMap.set(product.slug, product);
        }
      }
      setProducts(productMap);
    } catch (error) {
      console.error("Failed to load linked variants:", error);
    }
  };

  const handleOpenDialog = async () => {
    try {
      const [variantData, templateData, allProducts, brandData] =
        await Promise.all([
          listGen3ShippingVariants(),
          listGen3ShippingTemplates(),
          listAdminProductIndex(),
          getAdminTaxonomyOptions("catalog_brands"),
        ]);
      const sorted = variantData.sort((a, b) => {
        if (!a.shippingTemplateId && b.shippingTemplateId) return -1;
        if (a.shippingTemplateId && !b.shippingTemplateId) return 1;
        if (!a.shippingTemplateId && !b.shippingTemplateId) return 0;
        return a.shippingTemplateId!.localeCompare(b.shippingTemplateId!);
      });
      setAllVariants(sorted);

      setTemplates(
        new Map(templateData.map((template) => [template.id, template])),
      );
      setProducts(
        new Map(allProducts.map((product) => [product.slug, product])),
      );
      setBrands(new Map(brandData.map((brand) => [brand.slug, brand])));

      setDialogOpen(true);
    } catch (error) {
      console.error("Failed to load variant list:", error);
    }
  };

  const handleToggleVariant = (variantId: string) => {
    const newSelected = new Set(selectedVariants);
    if (newSelected.has(variantId)) {
      newSelected.delete(variantId);
    } else {
      newSelected.add(variantId);
    }
    setSelectedVariants(newSelected);
  };

  const handleToggleAll = (checked: boolean, variantIds: string[]) => {
    setSelectedVariants((prev) => {
      const next = new Set(prev);
      for (const variantId of variantIds) {
        if (checked) next.add(variantId);
        else next.delete(variantId);
      }
      return next;
    });
  };

  const handleBatchAssign = async () => {
    if (!id || selectedVariants.size === 0 || assigning) return;
    setAssigning(true);
    startNavigationProgress({ hold: true });
    try {
      const succeeded = await assignGen3ShippingTemplate(
        [...selectedVariants],
        id,
      );
      setMessage(t("shipping.batchAssignSuccess", { count: succeeded }));
      setMessageSuccess(true);
      setLeaveAfterSuccess(false);
      setDialogOpen(false);
      setSelectedVariants(new Set());
      fetchLinkedVariants();
    } catch (error) {
      console.error("Batch assign failed:", error);
      setMessage(t("shipping.batchAssignFailed"));
      setMessageSuccess(false);
    } finally {
      setAssigning(false);
      completeNavigationProgress();
    }
  };

  const handleUnlink = async (variantId: string) => {
    if (window.confirm(t("shipping.unlinkConfirm"))) {
      startNavigationProgress({ hold: true });
      try {
        await assignGen3ShippingTemplate([variantId], null, id);
        setMessage(t("shipping.unlinkSuccess"));
        setMessageSuccess(true);
        setLeaveAfterSuccess(false);
        fetchLinkedVariants();
      } catch (error) {
        console.error("Unlink failed:", error);
        setMessage(t("shipping.unlinkFailed"));
        setMessageSuccess(false);
      } finally {
        completeNavigationProgress();
      }
    }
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

      await saveGen3ShippingTemplate(
        {
          name,
          description: description || undefined,
          type,
          config,
          isActive,
        },
        id!,
      );

      setMessage(t("shipping.updateSuccess"));
      setMessageSuccess(true);
      setLeaveAfterSuccess(true);
    } catch (error) {
      console.error("Failed to update shipping template:", error);
      setMessage(t("shipping.updateFailed"));
      setMessageSuccess(false);
    } finally {
      setLoading(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("shipping.edit")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          if (leaveAfterSuccess) {
            router.push(adminHref(locale, "/admin/shipping-templates"));
            return;
          }
          setMessage("");
          setMessageSuccess(false);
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
              onChange={(e) => setType(e.target.value)}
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

        <AdminAccordionSection
          title={t("shipping.linkedVariantsTitle")}
          defaultExpanded
        >
          <LinkedVariantsTable
            variants={linkedVariants}
            products={products}
            onOpenDialog={handleOpenDialog}
            onUnlink={handleUnlink}
          />
        </AdminAccordionSection>

        <Box className="admin-form-actions">
          <Button
            type="submit"
            variant="contained"
            disabled={loading || messageSuccess}
          >
            {loading ? t("shipping.updating") : t("shipping.edit")}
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

      <BatchAssignDialog
        open={dialogOpen}
        variants={allVariants}
        selectedVariants={selectedVariants}
        templates={templates}
        products={products}
        brands={brands}
        currentTemplateId={id}
        currentTemplateName={name}
        assigning={assigning}
        onClose={() => {
          if (!assigning) setDialogOpen(false);
        }}
        onToggle={handleToggleVariant}
        onToggleAll={handleToggleAll}
        onAssign={handleBatchAssign}
      />
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
