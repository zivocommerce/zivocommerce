"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useEffect, useState } from "react";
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
import { useTranslations } from "next-intl";
import {
  deleteAdminCoupon,
  listAdminCoupons,
  type AdminCoupon,
} from "@/lib/admin/gen3Coupons";
import { resolveLocalizedText } from "@/i18n/locales";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import AdminLangToggle from "@/components/admin/AdminLangToggle";
import { useAdminListLanguage } from "@/components/admin/useAdminListLanguage";

const AUDIENCE_KEYS: Record<string, string> = {
  PUBLIC: "audiencePublic",
  FIRST_ORDER: "audienceFirstOrder",
  ASSIGNED: "audienceAssigned",
};

export default function CouponListPage() {
  const t = useTranslations("admin");
  const [coupons, setCoupons] = useState<Array<AdminCoupon>>([]);
  const [error, setError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [currentLang, setCurrentLang] = useAdminListLanguage();

  const load = async () => {
    try {
      setCoupons(await listAdminCoupons());
      setError(false);
    } catch (error) {
      console.error("Could not load coupons:", error);
      setError(true);
    } finally {
      setLoaded(true);
    }
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("coupons.title")}
        actions={
          <AdminNavButton href="/coupons/add">
            {t("coupons.add")}
          </AdminNavButton>
        }
      />

      {error && <AdminErrorDialog message={t("common.loadFailed")} />}
      <Paper sx={{ p: 2 }}>
        <Box className="admin-lang-filter" sx={{ mb: 2 }}>
          <AdminLangToggle value={currentLang} onChange={setCurrentLang} />
        </Box>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t("coupons.code")}</TableCell>
                <TableCell>{t("common.name")}</TableCell>
                <TableCell>{t("common.type")}</TableCell>
                <TableCell>{t("coupons.faceValue")}</TableCell>
                <TableCell>{t("coupons.audience")}</TableCell>
                <TableCell>{t("coupons.usage")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell>{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {loaded && coupons.length === 0 && !error && (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    {t("coupons.empty")}
                  </TableCell>
                </TableRow>
              )}
              {coupons.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>{c.code}</TableCell>
                  <TableCell>
                    {resolveLocalizedText(c.name, currentLang) || "Coupon"}
                  </TableCell>
                  <TableCell>{c.type}</TableCell>
                  <TableCell>
                    {c.type === "PERCENTAGE" ? `${c.value}%` : `$${c.value}`}
                  </TableCell>
                  <TableCell>
                    {AUDIENCE_KEYS[c.audience]
                      ? t(`coupons.${AUDIENCE_KEYS[c.audience]}`)
                      : c.audience}
                  </TableCell>
                  <TableCell>
                    {c.usageCount ?? 0}
                    {c.usageLimit != null ? ` / ${c.usageLimit}` : ""}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={
                        c.isActive ? t("common.enabled") : t("common.disabled")
                      }
                      color={c.isActive ? "success" : "default"}
                    />
                  </TableCell>
                  <TableCell>
                    <AdminNavIconButton
                      href={`/coupons/edit/${c.id}`}
                      aria-label={t("common.edit")}
                    >
                      <Edit />
                    </AdminNavIconButton>
                    <IconButton
                      color="error"
                      onClick={async () => {
                        if (
                          !c.id ||
                          !confirm(t("marketing.confirmDeleteShort"))
                        )
                          return;
                        try {
                          await deleteAdminCoupon(c.id);
                          await load();
                        } catch (error) {
                          console.error("Could not remove coupon:", error);
                          setError(true);
                        }
                      }}
                    >
                      <Delete />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
