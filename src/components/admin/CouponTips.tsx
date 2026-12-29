"use client";

import { Box } from "@mui/material";
import { useTranslations } from "next-intl";
import AdminAccordionSection from "@/components/admin/AdminAccordionSection";

interface CouponTipsProps {
  defaultExpanded?: boolean;
}

const richTags = {
  strong: (chunks: React.ReactNode) => <strong>{chunks}</strong>,
};

export default function CouponTips({
  defaultExpanded = false,
}: CouponTipsProps) {
  const t = useTranslations("admin");

  return (
    <AdminAccordionSection
      title={t("coupons.tipsTitle")}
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
          <strong>{t("coupons.tipsAudienceTitle")}</strong>{" "}
          {t("coupons.tipsAudienceIntro")}
          <ul style={{ marginTop: 8, paddingLeft: 20 }}>
            <li>{t.rich("coupons.tipsPublic", richTags)}</li>
            <li>{t.rich("coupons.tipsFirstOrder", richTags)}</li>
            <li>{t.rich("coupons.tipsAssigned", richTags)}</li>
          </ul>
        </li>
        <li>
          <strong>{t("coupons.tipsCodeTitle")}</strong>{" "}
          {t.rich("coupons.tipsCodeBody", richTags)}
        </li>
        <li>
          <strong>{t("coupons.tipsDiscountTitle")}</strong>
          <ul style={{ marginTop: 8, paddingLeft: 20 }}>
            <li>{t.rich("coupons.tipsFixed", richTags)}</li>
            <li>{t.rich("coupons.tipsPercent", richTags)}</li>
            <li>{t.rich("coupons.tipsMinOrder", richTags)}</li>
          </ul>
        </li>
        <li>
          <strong>{t("coupons.tipsLimitsTitle")}</strong>
          <ul style={{ marginTop: 8, paddingLeft: 20 }}>
            <li>{t.rich("coupons.tipsDates", richTags)}</li>
            <li>{t.rich("coupons.tipsUsage", richTags)}</li>
            <li>{t.rich("coupons.tipsStack", richTags)}</li>
          </ul>
        </li>
        <li>
          <strong>{t("coupons.tipsExamplesTitle")}</strong>
          <ul style={{ marginTop: 8, paddingLeft: 20 }}>
            <li>{t("coupons.tipsExample1")}</li>
            <li>{t("coupons.tipsExample2")}</li>
            <li>{t("coupons.tipsExample3")}</li>
          </ul>
        </li>
        <li>{t.rich("coupons.tipsDontForget", richTags)}</li>
      </Box>
    </AdminAccordionSection>
  );
}
