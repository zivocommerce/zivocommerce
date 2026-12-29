"use client";

import { Box, Typography } from "@mui/material";
import { useTranslations } from "next-intl";
import type { LanguageOption } from "@/i18n/locales";
import AdminRichTextShell from "@/components/admin/AdminRichTextShell";
import LocaleFieldTabs from "@/components/admin/LocaleFieldTabs";
import {
  filledMapFromStrings,
  useSectionLocale,
} from "@/components/admin/useSectionLocale";
import { useMemo } from "react";

interface ProductDetailProps {
  languages: LanguageOption[];
  detailContents: Record<string, string>;
  setDetailContents: (contents: Record<string, string>) => void;
  onUploadImage: (file: File) => Promise<string>;
}

export default function ProductDetail({
  languages,
  detailContents,
  setDetailContents,
  onUploadImage,
}: ProductDetailProps) {
  const t = useTranslations("admin");
  const [activeLang, setActiveLang] = useSectionLocale(languages);
  const filledByLang = useMemo(
    () => filledMapFromStrings(languages, detailContents, { stripHtml: true }),
    [languages, detailContents],
  );
  const content = detailContents[activeLang] || "";

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          flexWrap: "wrap",
          mb: 1,
        }}
      >
        <Typography variant="subtitle2">
          {languages.length > 1
            ? t("products.productDetailTitle", {
                lang: activeLang.toUpperCase(),
              })
            : t("products.productDetailTitlePlain")}
        </Typography>
        <LocaleFieldTabs
          languages={languages}
          value={activeLang}
          onChange={setActiveLang}
          filledByLang={filledByLang}
        />
      </Box>
      <AdminRichTextShell
        editorKey={activeLang}
        language={activeLang}
        content={content}
        onChange={(value) =>
          setDetailContents({
            ...detailContents,
            [activeLang]: value,
          })
        }
        onUploadImage={onUploadImage}
        variant="product"
        labels={{
          edit: t("products.detailEdit"),
          html: t("products.detailHtml"),
          htmlHint: t("products.detailHtmlHint"),
          preview: t("products.detailPreview"),
          previewHint: t("products.detailPreviewHint"),
        }}
        height={480}
        expandedHeight={760}
        expandLabel={t("products.descriptionExpand")}
        collapseLabel={t("products.descriptionCollapse")}
      />
    </Box>
  );
}
