"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useState, useEffect, useCallback } from "react";
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Box,
  Chip,
} from "@mui/material";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import AdminLangToggle from "@/components/admin/AdminLangToggle";
import { useAdminListLanguage } from "@/components/admin/useAdminListLanguage";
import { localizedPath } from "@/i18n/localizedPath";
import { langToLocale } from "@/i18n/locales";
import { Snackbar } from "@mui/material";
import { Delete, Edit, ContentCopy, OpenInNew } from "@mui/icons-material";
import { useLocale, useTranslations } from "next-intl";
import {
  listAdminPromotions,
  deleteAdminPromotion,
  type AdminPromotion,
} from "@/lib/admin/gen3Promotions";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import {
  getPromotionStatusMeta,
  isItemPercentagePromotion,
} from "@/lib/admin/promotionStatus";
import { resolveLocalizedText } from "@/i18n/locales";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";

function formatRange(
  start: string | null | undefined,
  end: string | null | undefined,
  lang: AdminUiLang,
  permanentLabel: string,
) {
  if (!start || !end) return "-";
  const formattedStart = formatAdminDate(start, lang);
  if (end.startsWith("9999-")) return formattedStart + " — " + permanentLabel;
  const formattedEnd = formatAdminDate(end, lang);
  if (formattedStart === "-" || formattedEnd === "-") return "-";
  return `${formattedStart} — ${formattedEnd}`;
}

export default function PromotionListPage() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;

  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [promotions, setPromotions] = useState<Array<AdminPromotion>>([]);
  const [currentLang, setCurrentLang] = useAdminListLanguage();

  const loadPromotions = useCallback(async () => {
    try {
      const data = await listAdminPromotions();
      const sorted = [...data]
        .filter(isItemPercentagePromotion)
        .sort(
          (a, b) =>
            Number(b.discountType === "VARIANT_RULES") -
              Number(a.discountType === "VARIANT_RULES") ||
            new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
        );
      setPromotions(sorted);
    } catch (error) {
      console.error("Failed to load promotions:", error);
      setErrorMessage(t("common.loadFailed"));
    }
  }, [t]);

  const handleDelete = async (id: string) => {
    if (!confirm(t("marketing.confirmDeletePromotion"))) return;
    try {
      await deleteAdminPromotion(id);
      await revalidateStorefront("promotions");
      loadPromotions();
    } catch (error) {
      console.error("Failed to delete promotion:", error);
      setErrorMessage(t("common.deleteFailed"));
    }
  };

  useEffect(() => {
    loadPromotions();
    const channel = new BroadcastChannel("catalog-promotions");
    channel.onmessage = loadPromotions;
    window.addEventListener("focus", loadPromotions);
    return () => {
      channel.close();
      window.removeEventListener("focus", loadPromotions);
    };
  }, [loadPromotions]);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("marketing.promotions")}
        actions={
          <AdminNavButton href="/promotions/add">
            {t("marketing.addPromotion")}
          </AdminNavButton>
        }
      />

      <Paper sx={{ p: 2 }}>
        <Box className="admin-lang-filter" sx={{ mb: 2 }}>
          <AdminLangToggle value={currentLang} onChange={setCurrentLang} />
        </Box>
        {errorMessage && (
          <AdminErrorDialog
            message={errorMessage}
            onClose={() => setErrorMessage("")}
          />
        )}
        <Snackbar
          open={!!notice}
          message={notice}
          autoHideDuration={2500}
          onClose={() => setNotice("")}
        />
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t("marketing.promotionName")}</TableCell>
                <TableCell>{t("marketing.discount")}</TableCell>
                <TableCell>{t("marketing.variantTotal")}</TableCell>
                <TableCell>{t("marketing.timeRange")}</TableCell>
                <TableCell>{t("marketing.priority")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell>{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {promotions.map((promotion) => {
                const meta = getPromotionStatusMeta(promotion);
                const path = localizedPath(
                  langToLocale(currentLang),
                  "/promotions/" + promotion.slug,
                );
                return (
                  <TableRow key={promotion.id}>
                    <TableCell>
                      {resolveLocalizedText(promotion.name, currentLang) ||
                        "Promotion"}
                    </TableCell>
                    <TableCell>{t("marketing.offerRules")}</TableCell>
                    <TableCell>
                      {t("marketing.variantCount", {
                        count: promotion.variantIds?.length ?? 0,
                      })}
                    </TableCell>
                    <TableCell>
                      {formatRange(
                        promotion.startDate,
                        promotion.endDate,
                        adminLang,
                        t("marketing.permanent"),
                      )}
                    </TableCell>
                    <TableCell>{promotion.priority ?? 0}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={t(`marketing.status.${meta.status}`)}
                        color={meta.color ?? "default"}
                      />
                    </TableCell>
                    <TableCell>
                      {promotion.isActive && (
                        <>
                          <IconButton
                            title={t("marketing.viewOffer")}
                            href={path}
                            target="_blank"
                            rel="noopener"
                          >
                            <OpenInNew />
                          </IconButton>
                          <IconButton
                            title={t("marketing.copyOffer")}
                            onClick={async () => {
                              const url = new URL(path, window.location.origin)
                                .href;
                              try {
                                await navigator.clipboard.writeText(url);
                                setNotice(t("marketing.copiedOffer"));
                              } catch {
                                window.prompt(t("marketing.copyOffer"), url);
                              }
                            }}
                          >
                            <ContentCopy />
                          </IconButton>
                        </>
                      )}
                      <AdminNavIconButton
                        href={`/promotions/edit/${promotion.id}`}
                        aria-label={t("common.edit")}
                      >
                        <Edit />
                      </AdminNavIconButton>
                      {promotion.discountType !== "VARIANT_RULES" && (
                        <IconButton
                          color="error"
                          onClick={() =>
                            promotion.id && handleDelete(promotion.id)
                          }
                        >
                          <Delete />
                        </IconButton>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
              {!promotions.length && (
                <TableRow>
                  <TableCell colSpan={7} align="center">
                    {t("marketing.emptyPromotions")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
