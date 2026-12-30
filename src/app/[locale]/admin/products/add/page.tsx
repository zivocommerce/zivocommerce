"use client";

import { richTextProblems } from "@/lib/richText/policy";
import {
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
} from "@/i18n/locales";

import { storefrontLocaleFromPathname } from "@/i18n/localizedPath";
import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter } from "next/navigation";

import { useState } from "react";
import { useRichTextEditor } from "@/hooks/useRichTextEditor";
import { useProductData } from "@/hooks/useProductData";
import ProductBasicInfo from "@/components/admin/product/ProductBasicInfo";
import ProductImages from "@/components/admin/product/ProductImages";
import ProductSpecifications from "@/components/admin/product/ProductSpecifications";
import ProductVariants, {
  Variant,
} from "@/components/admin/product/ProductVariants";
import ProductShipping from "@/components/admin/product/ProductShipping";
import ProductDetail from "@/components/admin/product/ProductDetail";
import ProductSEO from "@/components/admin/product/ProductSEO";
import ProductReferralCommission from "@/components/admin/product/ProductReferralCommission";
import { buildReferralCommissionPayload } from "@/utils/referralCommission";
import { fromDatetimeLocal } from "@/lib/admin/datetimeLocal";
import { stripLocalizedRichTextImages } from "@/lib/admin/richTextImageUrls";

import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { Box, Button, CircularProgress } from "@mui/material";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import AdminAccordionSection from "@/components/admin/AdminAccordionSection";
import { uploadAdminImage } from "@/lib/media/adminImageClient";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";

import { productSlugExists } from "@/lib/admin/gen3Products";
import { serializeProductSpecifications } from "@/lib/admin/productSpecifications";
import {
  buildSaveVariantPayload,
  saveProductAdmin,
} from "@/lib/admin/saveProductAdmin";
import { externalLinkInputIssue } from "@/config/fulfillment";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";
import { useTranslations } from "next-intl";
import { useStoreCommerce } from "@/components/StoreCommerceProvider";

export default function AddProduct() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const [names, setNames] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState("");
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const { currency } = useStoreCommerce();
  const [images, setImages] = useState<File[]>([]);
  const [imagePreviews, setImagePreviews] = useState<string[]>([]);
  const [categorySlug, setCategorySlug] = useState("");
  const [brandSlug, setBrandSlug] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [hasVariants, setHasVariants] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([
    { sku: "", price: "", stock: 0, attributes: {} },
  ]);
  const [isPublished, setIsPublished] = useState(false);
  const [fulfillmentType, setFulfillmentType] = useState("PHYSICAL");
  const [saleStartAt, setSaleStartAt] = useState("");
  const [specifications, setSpecifications] = useState<Record<string, string>>(
    {},
  );
  const [detailContents, setDetailContents] = useState<Record<string, string>>(
    {},
  );
  const { uploadImage } = useRichTextEditor();
  const [weight, setWeight] = useState("");
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("");
  const [seoTitles, setSeoTitles] = useState<Record<string, string>>({});
  const [seoDescriptions, setSeoDescriptions] = useState<
    Record<string, string>
  >({});
  const { categories, brands, tags } = useProductData();
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [referralUseGlobalRate, setReferralUseGlobalRate] = useState(true);
  const [referralRatePercent, setReferralRatePercent] = useState("");
  const [referralExcluded, setReferralExcluded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [messageSuccess, setMessageSuccess] = useState(false);
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setImages([...images, ...files]);
    const previews = files.map((file) => URL.createObjectURL(file));
    setImagePreviews([...imagePreviews, ...previews]);
  };

  const removeImage = (index: number) => {
    setImages(images.filter((_, i) => i !== index));
    setImagePreviews(imagePreviews.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messageSuccess) return;
    const variantsToSave = hasVariants ? variants : variants.slice(0, 1);
    const missing: string[] = [];
    if (!names[getPrimaryContentLanguage()]?.trim()) {
      missing.push(
        t("common.primaryLanguageField", {
          field: t("products.productName"),
          language: getPrimaryLanguageName(),
        }),
      );
    }
    if (!slug.trim()) missing.push(t("products.slugLabel"));
    if (hasVariants && variantsToSave.length === 0) {
      missing.push(t("products.variantSection"));
    }
    variantsToSave.forEach((variant, index) => {
      const prefix = hasVariants
        ? `${t("products.variantSection")} ${index + 1} · `
        : "";
      if (!variant.sku?.trim())
        missing.push(`${prefix}${t("products.skuCode")}`);
      if (!String(variant.price ?? "").trim()) {
        missing.push(`${prefix}${t("products.price")}`);
      }
      if (fulfillmentType === "EXTERNAL") {
        const linkIssue = externalLinkInputIssue(variant.externalLink);
        if (linkIssue === "empty") {
          missing.push(`${prefix}${t("products.externalLink")}`);
        } else if (linkIssue === "invalid") {
          missing.push(`${prefix}${t("products.externalLinkInvalid")}`);
        }
      }
    });
    if (missing.length > 0) {
      setMissingFields(missing);
      return;
    }

    const issues = richTextProblems(detailContents);
    if (issues) {
      setMessageSuccess(false);
      setMessage(t("richText.restricted", { issues }));
      return;
    }

    setLoading(true);
    startNavigationProgress({ hold: true });
    try {
      const nameData = Object.fromEntries(
        Object.entries(names).filter(([, v]) => v),
      );
      const descData = Object.fromEntries(
        Object.entries(descriptions).filter(([, v]) => v),
      );
      const seoTitleData = Object.fromEntries(
        Object.entries(seoTitles).filter(([, v]) => v),
      );
      const seoDescData = Object.fromEntries(
        Object.entries(seoDescriptions).filter(([, v]) => v),
      );
      let specificationsPayload: string | null;
      try {
        specificationsPayload = serializeProductSpecifications(specifications);
      } catch (error) {
        console.error("Failed to parse product specifications:", error);
        setMessage(t("products.addFailed"));
        setMessageSuccess(false);
        return;
      }
      const detailData = stripLocalizedRichTextImages(detailContents);

      const dimensions =
        length || width || height
          ? {
              length: length ? parseFloat(length) : undefined,
              width: width ? parseFloat(width) : undefined,
              height: height ? parseFloat(height) : undefined,
            }
          : null;

      // Check slug before uploading so failed creates do not leave orphan files.
      if (await productSlugExists(slug)) {
        setMessage(t("products.slugExists"));
        setMessageSuccess(false);
        return;
      }

      let referralFields;
      try {
        referralFields = buildReferralCommissionPayload(
          referralExcluded,
          referralUseGlobalRate,
          referralRatePercent,
        );
      } catch {
        setMessage(t("products.invalidCommissionRate"));
        setMessageSuccess(false);
        return;
      }

      const imageKeys: string[] = [];
      for (const image of images) {
        const path = await uploadAdminImage(image, "zivo-gallery/shelfitems");
        imageKeys.push(path);
      }

      const variantPayloads = [];
      for (const variant of variantsToSave) {
        const variantImageKeys: string[] = [];
        for (const image of variant.newImages || []) {
          const path = await uploadAdminImage(image, "zivo-gallery/shelfitems");
          variantImageKeys.push(path);
        }

        variantPayloads.push(
          buildSaveVariantPayload({
            sku: variant.sku,
            variantName: variant.variantName,
            price: variant.price,
            stock: variant.stock,
            soldIndividually: variant.soldIndividually,
            currency,
            outOfStockReason: variant.outOfStockReason,
            outOfStockMessage: variant.outOfStockMessage,
            attributes: variant.attributes,
            imageKeys: variantImageKeys,
            externalLink: variant.externalLink,
          }),
        );
      }

      const saveResult = await saveProductAdmin({
        mode: "create",
        product: {
          slug,
          name: JSON.stringify(nameData),
          description:
            Object.keys(descData).length > 0 ? JSON.stringify(descData) : null,
          imageKeys,
          categorySlug: categorySlug || null,
          brandSlug: brandSlug || null,
          hasVariants,
          isPublished,
          fulfillmentType,
          saleStartAt: fromDatetimeLocal(saleStartAt),
          sortOrder,
          specifications: specificationsPayload,
          detailContent:
            Object.keys(detailData).length > 0
              ? JSON.stringify(detailData)
              : null,
          weight: weight ? parseFloat(weight) : null,
          dimensions: dimensions ? JSON.stringify(dimensions) : null,
          currency,
          seoTitle:
            Object.keys(seoTitleData).length > 0
              ? JSON.stringify(seoTitleData)
              : null,
          seoDescription:
            Object.keys(seoDescData).length > 0
              ? JSON.stringify(seoDescData)
              : null,
          ...referralFields,
        },
        variants: variantPayloads,
        tagSlugs: selectedTags,
      });

      if (!saveResult.success) {
        console.error("Failed to add product:", saveResult);
        if (saveResult.code === "SLUG_EXISTS") {
          setMessage(t("products.slugExists"));
        } else {
          setMessage(t("products.addFailed"));
        }
        setMessageSuccess(false);
        return;
      }

      setMessage(t("products.addSuccess"));
      setMessageSuccess(true);
    } catch (error) {
      console.error("Failed to add product:", error);
      setMessage(t("products.addFailed"));
      setMessageSuccess(false);
    } finally {
      setLoading(false);
      completeNavigationProgress();
    }
  };

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("products.add")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          const locale = storefrontLocaleFromPathname(window.location.pathname);
          router.push(adminHref(locale, "/admin/products"));
        }}
      />

      {message && !messageSuccess && (
        <AdminErrorDialog
          title={t("common.saveFailed")}
          message={message}
          onClose={() => setMessage("")}
        />
      )}

      <Box
        component="form"
        className="admin-form"
        noValidate
        onSubmit={handleSubmit}
      >
        <AdminAccordionSection
          title={t("products.basicInfoSection")}
          defaultExpanded
        >
          <ProductBasicInfo
            languages={contentLanguages}
            names={names}
            setNames={setNames}
            slug={slug}
            setSlug={setSlug}
            sortOrder={sortOrder}
            setSortOrder={setSortOrder}
            isPublished={isPublished}
            setIsPublished={setIsPublished}
            fulfillmentType={fulfillmentType}
            setFulfillmentType={setFulfillmentType}
            saleStartAt={saleStartAt}
            setSaleStartAt={setSaleStartAt}
            descriptions={descriptions}
            setDescriptions={setDescriptions}
            categorySlug={categorySlug}
            setCategorySlug={setCategorySlug}
            brandSlug={brandSlug}
            setBrandSlug={setBrandSlug}
            categories={categories}
            brands={brands}
            tags={tags}
            selectedTags={selectedTags}
            setSelectedTags={setSelectedTags}
          />
          <Box sx={{ mt: 2 }}>
            <ProductImages
              imagePreviews={imagePreviews}
              onImageChange={handleImageChange}
              onRemoveImage={removeImage}
            />
          </Box>
        </AdminAccordionSection>

        <AdminAccordionSection title={t("products.generalSpecs")}>
          <ProductSpecifications
            languages={contentLanguages}
            specifications={specifications}
            setSpecifications={setSpecifications}
          />
        </AdminAccordionSection>

        <AdminAccordionSection
          title={t("products.variantSpecs")}
          defaultExpanded
        >
          <ProductVariants
            languages={contentLanguages}
            currency={currency}
            hasVariants={hasVariants}
            setHasVariants={setHasVariants}
            variants={variants}
            setVariants={setVariants}
            fulfillmentType={fulfillmentType}
          />
        </AdminAccordionSection>

        <AdminAccordionSection title={t("products.detailSection")}>
          <ProductDetail
            languages={contentLanguages}
            detailContents={detailContents}
            setDetailContents={setDetailContents}
            onUploadImage={uploadImage}
          />
        </AdminAccordionSection>

        <AdminAccordionSection title={t("products.shippingSpecs")}>
          <ProductShipping
            weight={weight}
            setWeight={setWeight}
            length={length}
            setLength={setLength}
            width={width}
            setWidth={setWidth}
            height={height}
            setHeight={setHeight}
          />
        </AdminAccordionSection>

        <AdminAccordionSection title={t("products.seoSection")}>
          <ProductSEO
            languages={contentLanguages}
            seoTitles={seoTitles}
            setSeoTitles={setSeoTitles}
            seoDescriptions={seoDescriptions}
            setSeoDescriptions={setSeoDescriptions}
          />
        </AdminAccordionSection>

        <AdminAccordionSection title={t("products.referralCommission")}>
          <ProductReferralCommission
            useGlobalRate={referralUseGlobalRate}
            setUseGlobalRate={setReferralUseGlobalRate}
            ratePercent={referralRatePercent}
            setRatePercent={setReferralRatePercent}
            excluded={referralExcluded}
            setExcluded={setReferralExcluded}
          />
        </AdminAccordionSection>

        <Box className="admin-form-actions">
          <Button
            type="submit"
            variant="contained"
            disabled={loading || messageSuccess}
            startIcon={
              loading ? (
                <CircularProgress size={18} color="inherit" />
              ) : undefined
            }
          >
            {t("products.add")}
          </Button>
          <Button
            variant="outlined"
            disabled={loading}
            onClick={() => {
              const locale = storefrontLocaleFromPathname(
                window.location.pathname,
              );
              router.push(adminHref(locale, "/admin/products"));
            }}
          >
            {t("common.cancel")}
          </Button>
        </Box>
      </Box>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
