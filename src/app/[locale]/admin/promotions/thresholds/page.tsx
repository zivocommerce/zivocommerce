"use client";

import { useState, useEffect } from "react";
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
import { Delete, Edit } from "@mui/icons-material";
import { useLocale, useTranslations } from "next-intl";
import {
  listAdminPromotions,
  deleteAdminPromotion,
  type AdminPromotion,
} from "@/lib/admin/gen3Promotions";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import {
  getPromotionStatusMeta,
  isOrderThresholdPromotion,
} from "@/lib/admin/promotionStatus";
import { resolveLocalizedText } from "@/i18n/locales";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import AdminLangToggle from "@/components/admin/AdminLangToggle";
import { useAdminListLanguage } from "@/components/admin/useAdminListLanguage";

function formatRange(
  start: string | null | undefined,
  end: string | null | undefined,
  lang: AdminUiLang,
) {
  if (!start || !end) return "-";
  const formattedStart = formatAdminDate(start, lang);
  const formattedEnd = formatAdminDate(end, lang);
  if (formattedStart === "-" || formattedEnd === "-") return "-";
  return `${formattedStart} — ${formattedEnd}`;
}

export default function ThresholdListPage() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;

  const [promotions, setPromotions] = useState<Array<AdminPromotion>>([]);
  const [currentLang, setCurrentLang] = useAdminListLanguage();

  const load = async () => {
    const data = await listAdminPromotions();
    setPromotions(
      [...data]
        .filter(isOrderThresholdPromotion)
        .sort(
          (a, b) =>
            new Date(b.startDate).getTime() - new Date(a.startDate).getTime(),
        ),
    );
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("marketing.thresholds")}
        actions={
          <AdminNavButton href="/promotions/thresholds/add">
            {t("marketing.addThreshold")}
          </AdminNavButton>
        }
      />

      <Paper sx={{ p: 2 }}>
        <Box className="admin-lang-filter" sx={{ mb: 2 }}>
          <AdminLangToggle value={currentLang} onChange={setCurrentLang} />
        </Box>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t("marketing.promotionName")}</TableCell>
                <TableCell>{t("marketing.threshold")}</TableCell>
                <TableCell>{t("marketing.reduction")}</TableCell>
                <TableCell>{t("marketing.time")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell>{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {promotions.map((p) => {
                const meta = getPromotionStatusMeta(p);
                return (
                  <TableRow key={p.id}>
                    <TableCell>
                      {resolveLocalizedText(p.name, currentLang) || "Promotion"}
                    </TableCell>
                    <TableCell>${p.minOrderAmount ?? 0}</TableCell>
                    <TableCell>
                      {p.discountType === "PERCENTAGE"
                        ? `${p.discountValue}%`
                        : `$${p.discountValue}`}
                    </TableCell>
                    <TableCell>
                      {formatRange(p.startDate, p.endDate, adminLang)}
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={t(`marketing.status.${meta.status}`)}
                        color={meta.color ?? "default"}
                      />
                    </TableCell>
                    <TableCell>
                      <AdminNavIconButton
                        href={`/promotions/thresholds/edit/${p.id}`}
                        aria-label={t("common.edit")}
                      >
                        <Edit />
                      </AdminNavIconButton>
                      <IconButton
                        color="error"
                        onClick={async () => {
                          if (
                            !p.id ||
                            !confirm(t("marketing.confirmDeleteShort"))
                          )
                            return;
                          await deleteAdminPromotion(p.id);
                          await revalidateStorefront("promotions");
                          load();
                        }}
                      >
                        <Delete />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                );
              })}
              {!promotions.length && (
                <TableRow>
                  <TableCell colSpan={6} align="center">
                    {t("marketing.emptyThresholds")}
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
