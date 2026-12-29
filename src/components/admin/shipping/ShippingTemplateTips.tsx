"use client";

import { Box } from "@mui/material";
import { useTranslations } from "next-intl";
import AdminAccordionSection from "@/components/admin/AdminAccordionSection";

interface ShippingTemplateTipsProps {
  defaultExpanded?: boolean;
}

const richTags = {
  strong: (chunks: React.ReactNode) => <strong>{chunks}</strong>,
  code: (chunks: React.ReactNode) => <code>{chunks}</code>,
};

export default function ShippingTemplateTips({
  defaultExpanded = false,
}: ShippingTemplateTipsProps) {
  const t = useTranslations("admin");

  return (
    <AdminAccordionSection
      title={t("shipping.tipsTitle")}
      defaultExpanded={defaultExpanded}
      collapsible
    >
      <Box
        component="ul"
        sx={{
          m: 0,
          pl: 2.5,
          color: "text.secondary",
          fontSize: "0.9rem",
          "& li": { mb: 1.25 },
          "& strong": { color: "text.primary" },
        }}
      >
        <li>
          <strong>{t("shipping.tipsRegionTitle")}</strong>{" "}
          {t.rich("shipping.tipsRegionBody", richTags)}
        </li>
        <li>
          <strong>{t("shipping.tipsBillingTitle")}</strong>{" "}
          {t("shipping.tipsBillingIntro")}
          <ul style={{ marginTop: 8, paddingLeft: 20 }}>
            <li>{t.rich("shipping.tipsFixedShipping", richTags)}</li>
            <li>{t.rich("shipping.tipsPerQty", richTags)}</li>
            <li>{t.rich("shipping.tipsPerWeight", richTags)}</li>
          </ul>
        </li>
        <li>
          <strong>{t("shipping.tipsFieldTitle")}</strong>
          <ul style={{ marginTop: 8, paddingLeft: 20 }}>
            <li>{t.rich("shipping.tipsBasePrice", richTags)}</li>
            <li>{t.rich("shipping.tipsPerItem", richTags)}</li>
            <li>{t.rich("shipping.tipsFreeShipping", richTags)}</li>
            <li>{t.rich("shipping.tipsEstimatedDays", richTags)}</li>
          </ul>
        </li>
        <li>{t.rich("shipping.tipsMultipleCarriers", richTags)}</li>
        <li>
          <strong>{t("shipping.tipsExamplesTitle")}</strong>
          <ul style={{ marginTop: 8, paddingLeft: 20 }}>
            <li>{t("shipping.tipsExample1")}</li>
            <li>{t("shipping.tipsExample2")}</li>
            <li>{t("shipping.tipsExample3")}</li>
          </ul>
        </li>
        <li>{t.rich("shipping.tipsDontForget", richTags)}</li>
      </Box>
    </AdminAccordionSection>
  );
}
