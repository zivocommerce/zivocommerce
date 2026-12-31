"use client";
import { type ReportImport } from "@/lib/admin/formatAdminImportMessage";

import { Alert, Box, Typography } from "@mui/material";
import { useTranslations } from "next-intl";
import type { ComponentType } from "react";
import BannerImportSection from "./BannerImportSection";
import BatchBrandImportSection from "./BatchBrandImportSection";
import BlogCategoryImportSection from "./BlogCategoryImportSection";
import BlogPostImportSection from "./BlogPostImportSection";
import BrandCategoryImportSection from "./BrandCategoryImportSection";
import CategoryImportSection from "./CategoryImportSection";
import ImportStepCard from "./ImportStepCard";
import ProductBatchImportSection from "./ProductBatchImportSection";
import MenusImportSection from "./MenusImportSection";
import PromotionImportSection from "./PromotionImportSection";
import SeoPagesImportSection from "./SeoPagesImportSection";
import SiteSettingsImportSection from "./SiteSettingsImportSection";
import ShippingTemplateImportSection from "./ShippingTemplateImportSection";
import TagImportSection from "./TagImportSection";

interface SingleImportTabProps {
  loading: boolean;
  onLoadingChange: (loading: boolean) => void;
  onMessage: ReportImport;
  onProgress: (progress: number) => void;
}

interface ImportStepConfig {
  step: number;
  titleKey: string;
  folder: string;
  Component: ComponentType<SingleImportTabProps>;
}

const IMPORT_STEPS: ImportStepConfig[] = [
  {
    step: 1,
    titleKey: "siteSettings",
    folder: "site-settings/",
    Component: SiteSettingsImportSection,
  },
  {
    step: 2,
    titleKey: "seoPages",
    folder: "seo-pages/",
    Component: SeoPagesImportSection,
  },
  {
    step: 3,
    titleKey: "brandCategories",
    folder: "brandCategories/",
    Component: BrandCategoryImportSection,
  },
  {
    step: 4,
    titleKey: "categories",
    folder: "categories/",
    Component: CategoryImportSection,
  },
  { step: 5, titleKey: "tags", folder: "tags/", Component: TagImportSection },
  {
    step: 6,
    titleKey: "brands",
    folder: "brandsData/",
    Component: BatchBrandImportSection,
  },
  {
    step: 7,
    titleKey: "menus",
    folder: "menus/",
    Component: MenusImportSection,
  },
  {
    step: 8,
    titleKey: "products",
    folder: "productData/",
    Component: ProductBatchImportSection,
  },
  {
    step: 9,
    titleKey: "shippingTemplates",
    folder: "shipping-templates/",
    Component: ShippingTemplateImportSection,
  },
  {
    step: 10,
    titleKey: "blogCategories",
    folder: "blogCategories/",
    Component: BlogCategoryImportSection,
  },
  {
    step: 11,
    titleKey: "blogPosts",
    folder: "blogPosts/",
    Component: BlogPostImportSection,
  },
  {
    step: 12,
    titleKey: "banners",
    folder: "carousel/",
    Component: BannerImportSection,
  },
  {
    step: 13,
    titleKey: "layout",
    folder: "layout/",
    Component: LayoutImportSection,
  },
  {
    step: 14,
    titleKey: "promotions",
    folder: "promotions/",
    Component: PromotionImportSection,
  },
];

function LayoutImportSection(props: SingleImportTabProps) {
  return <BannerImportSection {...props} pack="layout" />;
}

export default function SingleImportTab(props: SingleImportTabProps) {
  const t = useTranslations("admin");
  return (
    <Box>
      <Alert severity="info" sx={{ mb: 2 }}>
        <Typography variant="body2" component="div">
          {t("system.import.guide")}
        </Typography>
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: 0.75,
            mt: 1.5,
          }}
        >
          {IMPORT_STEPS.map(({ step, titleKey, folder }) => (
            <Typography
              key={step}
              variant="caption"
              component="span"
              sx={{
                px: 1,
                py: 0.25,
                borderRadius: 1,
                bgcolor: "action.hover",
              }}
            >
              {step}.{" "}
              {t(
                `system.import.entities.${titleKey}` as "system.import.entities.tags",
              )}
              <Typography
                component="span"
                variant="caption"
                color="text.secondary"
                sx={{ ml: 0.5 }}
              >
                ({folder})
              </Typography>
            </Typography>
          ))}
        </Box>
      </Alert>

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
          gap: { xs: 2, md: 3 },
          alignItems: "stretch",
          p: { xs: 0, md: 0.5 },
        }}
      >
        {IMPORT_STEPS.map(({ step, titleKey, Component }) => (
          <ImportStepCard
            key={step}
            step={step}
            title={t(
              `system.import.steps.${titleKey}` as "system.import.steps.tags",
            )}
          >
            <Component {...props} />
          </ImportStepCard>
        ))}
      </Box>
    </Box>
  );
}
