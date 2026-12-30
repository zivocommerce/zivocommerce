"use client";

import { richTextProblems } from "@/lib/richText/policy";
import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import {
  getPrimaryContentLanguage,
  getPrimaryLanguageName,
} from "@/i18n/locales";

import { adminHref } from "@/lib/admin/adminPaths";

import { useRouter, useParams } from "next/navigation";

import { useState, useEffect, useCallback } from "react";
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
import {
  buildReferralCommissionPayload,
  referralCommissionStateFromProduct,
} from "@/utils/referralCommission";
import { fromDatetimeLocal, toDatetimeLocal } from "@/lib/admin/datetimeLocal";

import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { Box, Button, CircularProgress } from "@mui/material";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";
import AdminSuccessDialog from "@/components/admin/AdminSuccessDialog";
import { useAdminMissingFields } from "@/components/admin/AdminValidationDialog";
import AdminAccordionSection from "@/components/admin/AdminAccordionSection";
import { uploadAdminImage } from "@/lib/media/adminImageClient";
import { useEnabledLanguages } from "@/components/EnabledLocalesProvider";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import { localizedHtmlStrings } from "@/lib/admin/localizedHtml";
import {
  expandLocalizedRichTextImages,
  stripLocalizedRichTextImages,
} from "@/lib/admin/richTextImageUrls";

import {
  getAdminProduct,
  getAdminProductRelations,
} from "@/lib/admin/gen3Products";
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
import { readCurrencyPriceInput } from "@/lib/pricing/resolveEffectivePrice";

export default function EditProduct() {
  const contentLanguages = useEnabledLanguages();
  const t = useTranslations("admin");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const productSlug = decodeURIComponent(params?.slug as string);
  const [names, setNames] = useState<Record<string, string>>({});
  const [slug, setSlug] = useState("");
  const [descriptions, setDescriptions] = useState<Record<string, string>>({});
  const { currency } = useStoreCommerce();
  const [categorySlug, setCategorySlug] = useState("");
  const [brandSlug, setBrandSlug] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [hasVariants, setHasVariants] = useState(false);
  const [variants, setVariants] = useState<Variant[]>([]);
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
  const [existingImages, setExistingImages] = useState<string[]>([]);
  const [existingImageUrls, setExistingImageUrls] = useState<string[]>([]);
  const [newImages, setNewImages] = useState<File[]>([]);
  const [newImagePreviews, setNewImagePreviews] = useState<string[]>([]);
  const { categories, brands, tags } = useProductData();
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [referralUseGlobalRate, setReferralUseGlobalRate] = useState(true);
  const [referralRatePercent, setReferralRatePercent] = useState("");
  const [referralExcluded, setReferralExcluded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageStatus, setMessageStatus] = useState<
    "loadError" | "saveError" | "success"
  >("saveError");
  const messageSuccess = messageStatus === "success";
  const { setMissingFields, missingFieldsDialog } = useAdminMissingFields();

  const loadProduct = useCallback(async () => {
    try {
      const [data, relations] = await Promise.all([
        getAdminProduct(productSlug),
        getAdminProductRelations(productSlug),
      ]);
      if (data) {
        const nameObj =
          typeof data.name === "string" ? JSON.parse(data.name) : data.name;
        const descObj = data.description
          ? typeof data.description === "string"
            ? JSON.parse(data.description)
            : data.description
          : {};

        setNames(nameObj || {});
        setSlug(data.slug || "");
        setDescriptions(descObj || {});
        setCategorySlug(data.categorySlug || "");
        setBrandSlug(data.brandSlug || "");
        setSortOrder(data.sortOrder || 0);
        setHasVariants(data.hasVariants || false);
        setIsPublished(data.isPublished || false);
        setFulfillmentType(
          data.fulfillmentType === "DIGITAL" ||
            data.fulfillmentType === "EXTERNAL"
            ? data.fulfillmentType
            : "PHYSICAL",
        );
        setSaleStartAt(toDatetimeLocal(data.saleStartAt));

        const referralState = referralCommissionStateFromProduct(data);
        setReferralExcluded(referralState.excluded);
        setReferralUseGlobalRate(referralState.useGlobalRate);
        setReferralRatePercent(referralState.ratePercent);

        if (data.specifications) {
          const specObj =
            typeof data.specifications === "string"
              ? JSON.parse(data.specifications)
              : data.specifications;
          setSpecifications(
            Object.fromEntries(
              Object.entries((specObj as Record<string, unknown>) || {}).map(
                ([lang, value]) => [
                  lang,
                  typeof value === "string" ? value : JSON.stringify(value),
                ],
              ),
            ),
          );
        }

        if (data.detailContent) {
          const detailObj =
            typeof data.detailContent === "string"
              ? JSON.parse(data.detailContent)
              : data.detailContent;
          // DB stores storage keys; expand to CDN URLs so the editor can display images
          setDetailContents(
            expandLocalizedRichTextImages(
              localizedHtmlStrings(detailObj as Record<string, unknown> | null),
            ),
          );
        }

        if (data.weight) setWeight(data.weight.toString());
        if (data.dimensions) {
          const dims =
            typeof data.dimensions === "string"
              ? JSON.parse(data.dimensions)
              : data.dimensions;
          if ((dims as any).length) setLength((dims as any).length.toString());
          if ((dims as any).width) setWidth((dims as any).width.toString());
          if ((dims as any).height) setHeight((dims as any).height.toString());
        }

        if (data.seoTitle) {
          const seoTitleObj =
            typeof data.seoTitle === "string"
              ? JSON.parse(data.seoTitle)
              : data.seoTitle;
          setSeoTitles(seoTitleObj || {});
        }

        if (data.seoDescription) {
          const seoDescObj =
            typeof data.seoDescription === "string"
              ? JSON.parse(data.seoDescription)
              : data.seoDescription;
          setSeoDescriptions(seoDescObj || {});
        }

        if (data.imageKeys && data.imageKeys.length > 0) {
          const validKeys = data.imageKeys.filter(
            (key): key is string => key !== null,
          );
          setExistingImages(validKeys);
          // Use CDN URLs (same as storefront / admin categories). Amplify getUrl
          // signed links are flaky under parallel loads and expire — causing
          // intermittent gray Avatar fallbacks on product images.
          setExistingImageUrls(
            validKeys.map((key) =>
              getCachedCdnImageUrl(key, "Product", {
                updatedAt: data.updatedAt,
                size: { width: 160, height: 160 },
              }),
            ),
          );
        }

        setSelectedTags(relations.tagSlugs);
        const allVariants = relations.variants;

        const variantsWithUrls = allVariants.map((v) => {
          const attrsObj =
            typeof v.attributes === "string"
              ? JSON.parse(v.attributes)
              : v.attributes;

          const existingImageKeys = (v.imageKeys ?? []).filter(
            (key): key is string => Boolean(key),
          );
          const existingImageUrls = existingImageKeys.map((key) =>
            getCachedCdnImageUrl(key, "Variant", {
              updatedAt: data.updatedAt,
              size: { width: 120, height: 120 },
            }),
          );

          return {
            id: v.id,
            sku: v.sku,
            variantName: v.variantName ?? "",
            price: readCurrencyPriceInput(v.price, currency),
            stock: v.stock || 0,
            soldIndividually: v.soldIndividually === true,
            outOfStockReason: v.outOfStockReason || undefined,
            outOfStockMessage: (() => {
              const raw = v.outOfStockMessage;
              if (!raw) return {};
              if (typeof raw === "string") {
                try {
                  return JSON.parse(raw) || {};
                } catch {
                  return {};
                }
              }
              return (raw as Record<string, string>) || {};
            })(),
            attributes: attrsObj || {},
            existingImageKeys,
            existingImageUrls,
            newImages: [],
            newImagePreviews: [],
            externalLink: v.externalLink || "",
          };
        });

        const loadedVariants =
          variantsWithUrls.length > 0
            ? variantsWithUrls
            : [
                {
                  sku: "",
                  price: "",
                  stock: 0,
                  attributes: {},
                },
              ];
        // Keep every stored row. Single-SKU mode used to hide all but the
        // first, which made duplicate rows impossible to delete.
        setVariants(loadedVariants);
      }
    } catch (error) {
      console.error("Failed to load product:", error);
      setMessageStatus("loadError");
      setMessage(t("products.loadFailed"));
    } finally {
      setLoading(false);
    }
  }, [productSlug, t, currency]);

  useEffect(() => {
    if (productSlug) loadProduct();
  }, [productSlug, loadProduct]);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    setNewImages([...newImages, ...files]);
    const previews = files.map((file) => URL.createObjectURL(file));
    setNewImagePreviews([...newImagePreviews, ...previews]);
  };

  const removeExistingImage = (index: number) => {
    setExistingImages(existingImages.filter((_, i) => i !== index));
    setExistingImageUrls(existingImageUrls.filter((_, i) => i !== index));
  };

  const removeNewImage = (index: number) => {
    setNewImages(newImages.filter((_, i) => i !== index));
    setNewImagePreviews(newImagePreviews.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (messageSuccess) return;
    if (!hasVariants && variants.length > 1) {
      setMessage(t("products.singleVariantExtraRows"));
      setMessageStatus("saveError");
      return;
    }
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

    if (slug !== productSlug) {
      setMessage(t("products.slugImmutable"));
      setMessageStatus("saveError");
      return;
    }

    const issues = richTextProblems(detailContents);
    if (issues) {
      setMessageStatus("saveError");
      setMessage(t("richText.restricted", { issues }));
      return;
    }

    setSaving(true);
    startNavigationProgress({ hold: true });
    try {
      const nameData = Object.fromEntries(
        Object.entries(names).filter(([, v]) => v),
      );
      const descData = Object.fromEntries(
        Object.entries(descriptions).filter(([, v]) => v),
      );
      let specificationsPayload: string | null;
      try {
        specificationsPayload = serializeProductSpecifications(specifications);
      } catch (error) {
        console.error("Failed to parse product specifications:", error);
        setMessage(t("products.updateFailed"));
        setMessageStatus("saveError");
        return;
      }
      // Persist storage keys (not full CDN URLs), same as blog rich text
      const detailData = stripLocalizedRichTextImages(detailContents);
      const seoTitleData = Object.fromEntries(
        Object.entries(seoTitles).filter(([, v]) => v),
      );
      const seoDescData = Object.fromEntries(
        Object.entries(seoDescriptions).filter(([, v]) => v),
      );

      const dimensions =
        length || width || height
          ? {
              length: length ? parseFloat(length) : undefined,
              width: width ? parseFloat(width) : undefined,
              height: height ? parseFloat(height) : undefined,
            }
          : null;

      const newImageKeys: string[] = [];
      for (const image of newImages) {
        const path = await uploadAdminImage(image, "zivo-gallery/shelfitems");
        newImageKeys.push(path);
      }

      const allImageKeys = [...existingImages, ...newImageKeys];

      let referralFields;
      try {
        referralFields = buildReferralCommissionPayload(
          referralExcluded,
          referralUseGlobalRate,
          referralRatePercent,
        );
      } catch {
        setMessage(t("products.invalidCommissionRate"));
        setMessageStatus("saveError");
        return;
      }

      const variantPayloads = [];
      for (const variant of variantsToSave) {
        const uploadedVariantKeys: string[] = [];
        for (const image of variant.newImages || []) {
          const path = await uploadAdminImage(image, "zivo-gallery/shelfitems");
          uploadedVariantKeys.push(path);
        }
        const variantImageKeys = [
          ...(variant.existingImageKeys || []),
          ...uploadedVariantKeys,
        ];

        variantPayloads.push(
          buildSaveVariantPayload({
            id: variant.id,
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
        mode: "update",
        product: {
          slug: productSlug,
          name: JSON.stringify(nameData),
          description:
            Object.keys(descData).length > 0 ? JSON.stringify(descData) : null,
          imageKeys: allImageKeys,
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
        console.error("Failed to update product:", saveResult);
        setMessage(
          `${t("products.updateFailed")}${
            saveResult.message
              ? ` (${saveResult.code ? saveResult.code + ": " : ""}${saveResult.message})`
              : ""
          }`,
        );
        setMessageStatus("saveError");
        return;
      }

      setMessage(t("products.updateSuccess"));
      setMessageStatus("success");
    } catch (error) {
      console.error("Failed to update product:", error);
      setMessage(t("products.updateFailed"));
      setMessageStatus("saveError");
    } finally {
      setSaving(false);
      completeNavigationProgress();
    }
  };

  if (loading) {
    return (
      <AdminPage maxWidth="lg">
        <AdminLoading />
      </AdminPage>
    );
  }

  const allImages = [...existingImageUrls, ...newImagePreviews];
  const handleRemoveImage = (index: number) => {
    if (index < existingImageUrls.length) {
      removeExistingImage(index);
    } else {
      removeNewImage(index - existingImageUrls.length);
    }
  };

  return (
    <AdminPage maxWidth="lg">
      <AdminPageHeader title={t("products.edit")} />

      {missingFieldsDialog}
      <AdminSuccessDialog
        open={Boolean(message && messageSuccess)}
        message={message}
        onConfirm={() => {
          router.push(adminHref(locale, "/admin/products"));
        }}
      />

      {message && !messageSuccess && (
        <AdminErrorDialog
          title={
            messageStatus === "loadError"
              ? t("common.loadFailed")
              : t("common.saveFailed")
          }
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
            slugReadOnly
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
              imagePreviews={allImages}
              onImageChange={handleImageChange}
              onRemoveImage={handleRemoveImage}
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

        <AdminAccordionSection title={t("products.variantSpecs")}>
          <ProductVariants
            productSlug={productSlug}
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
            disabled={saving || messageSuccess}
            startIcon={
              saving ? (
                <CircularProgress size={18} color="inherit" />
              ) : undefined
            }
          >
            {t("products.saveChanges")}
          </Button>
          <Button
            variant="outlined"
            disabled={saving}
            onClick={() => router.push(adminHref(locale, "/admin/products"))}
          >
            {t("common.cancel")}
          </Button>
        </Box>
      </Box>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
