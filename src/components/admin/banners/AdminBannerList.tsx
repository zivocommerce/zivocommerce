"use client";

import { getPrimaryContentLanguage } from "@/i18n/locales";

import { useCallback, useMemo, useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Button,
  Chip,
  Box,
  Alert,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  TextField,
  MenuItem,
} from "@mui/material";
import { Delete, Edit } from "@mui/icons-material";
import {
  gen3StorefrontBanners,
  type StorefrontBanner,
} from "@/lib/admin/gen3StorefrontBanners";
import { MODEL_LIST_PAGE_SIZE, listAllModelPages } from "@/lib/data/listAll";
import { getCachedCdnImageUrl } from "@/utils/cdn";
import { revalidateStorefront } from "@/lib/admin/revalidateStorefront";
import { normalizeBannerLocale } from "@/lib/banners/bannerLocale";
import { isAdminBannerPosition } from "@/lib/banners/positions";
import {
  bannerAdminAddPath,
  bannerAdminEditPath,
  bannerAdminListPath,
  bannerScopeForPosition,
  isPositionInScope,
  positionsForScope,
  type BannerAdminScope,
} from "@/lib/banners/bannerAdminScope";
import { deleteBannerImageIfOrphan } from "@/lib/banners/bannerStorageCleanup";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import AdminLangToggle from "@/components/admin/AdminLangToggle";
import { useAdminListLanguage } from "@/components/admin/useAdminListLanguage";
import { adminHref } from "@/lib/admin/adminPaths";
import { storefrontLocaleFromPathname } from "@/i18n/localizedPath";

const ALL_POSITIONS = "__all__";

function bannerTitleLabel(
  title: unknown,
  locale: string,
  textOnImage: string,
): string {
  const titleObj =
    typeof title === "string"
      ? (() => {
          try {
            return JSON.parse(title || "{}") as Record<string, string>;
          } catch {
            return {};
          }
        })()
      : ((title as Record<string, string> | null) ?? {});
  return (
    titleObj?.[locale]?.trim() ||
    Object.values(titleObj || {}).find((v) => v?.trim()) ||
    textOnImage
  );
}

export default function AdminBannerList({
  scope,
}: {
  scope: BannerAdminScope;
}) {
  const t = useTranslations("admin");
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPosition = searchParams.get("position");
  const scopePositions = positionsForScope(scope);
  const copyPrefix = scope === "layout" ? "layoutBanners" : "banners";
  const [banners, setBanners] = useState<Array<StorefrontBanner>>([]);
  const [currentLang, setCurrentLang] = useAdminListLanguage();
  const [positionFilter, setPositionFilter] = useState(
    scope === "layout" && isPositionInScope(scope, requestedPosition)
      ? requestedPosition
      : ALL_POSITIONS,
  );
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [messageSeverity, setMessageSeverity] = useState<"success" | "error">(
    "success",
  );

  useEffect(() => {
    if (scope !== "carousel" || !requestedPosition) return;
    const targetScope = bannerScopeForPosition(requestedPosition);
    if (targetScope !== "layout") return;
    const locale = storefrontLocaleFromPathname(window.location.pathname);
    router.replace(
      adminHref(
        locale,
        `/admin${bannerAdminListPath("layout")}?position=${encodeURIComponent(requestedPosition)}`,
      ),
    );
  }, [requestedPosition, router, scope]);

  const loadBanners = useCallback(async () => {
    try {
      const data = await listAllModelPages((nextToken) =>
        gen3StorefrontBanners.list({
          limit: MODEL_LIST_PAGE_SIZE,
          nextToken,
        }),
      );
      const rows = (data ?? []).filter(
        (item): item is NonNullable<typeof item> =>
          item != null &&
          isAdminBannerPosition(item.position) &&
          isPositionInScope(scope, item.position),
      );
      const sorted = [...rows].sort((a, b) => {
        const positionCompare = String(a.position).localeCompare(
          String(b.position),
        );
        if (positionCompare !== 0) return positionCompare;
        return (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
      });
      setBanners(sorted);
    } catch (error) {
      console.error("Failed to load banners:", error);
    }
  }, [scope]);

  const filteredBanners = useMemo(() => {
    const byPosition =
      positionFilter === ALL_POSITIONS
        ? banners
        : banners.filter((banner) => banner.position === positionFilter);
    return byPosition.filter(
      (banner) => normalizeBannerLocale(banner.locale) === currentLang,
    );
  }, [banners, currentLang, positionFilter]);

  const handleDelete = async (id: string) => {
    if (deletingId) return;
    if (!confirm(t(`${copyPrefix}.confirmDelete`))) return;

    const banner = banners.find((row) => row.id === id);
    const imageKey = banner?.imageKey;
    setDeletingId(id);
    setMessage("");

    try {
      await gen3StorefrontBanners.delete({ id });
      setBanners((prev) => prev.filter((row) => row.id !== id));
      setDeletingId(null);
      setMessageSeverity("success");
      setMessage(t("common.deleteSuccess"));

      try {
        await deleteBannerImageIfOrphan(imageKey, { excludeBannerId: id });
        await revalidateStorefront("banners");
        await loadBanners();
      } catch (cleanupError) {
        console.error("Failed to clean up banner assets:", cleanupError);
        await loadBanners();
      }
    } catch (error) {
      console.error("Failed to delete banner:", error);
      setDeletingId(null);
      setMessageSeverity("error");
      setMessage(t(`${copyPrefix}.deleteFailed`));
    }
  };

  useEffect(() => {
    loadBanners();
  }, [loadBanners]);

  const addHref = bannerAdminAddPath(
    scope,
    positionFilter === ALL_POSITIONS ? undefined : positionFilter,
  );
  const showPosition = scope === "layout";
  const columnCount = showPosition ? 8 : 7;

  return (
    <AdminPage>
      <AdminPageHeader
        title={t(`${copyPrefix}.title`)}
        subtitle={t(`${copyPrefix}.listHint`)}
        actions={
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {scope === "carousel" && (
              <AdminNavButton variant="outlined" href="/system/theme">
                {t("system.theme.carouselLayout")}
              </AdminNavButton>
            )}
            <AdminNavButton href={addHref}>
              {t(`${copyPrefix}.addBtn`)}
            </AdminNavButton>
          </Box>
        }
      />

      <Paper sx={{ p: 2 }}>
        <Box
          sx={{
            mb: 2,
            display: "flex",
            gap: 2,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <AdminLangToggle value={currentLang} onChange={setCurrentLang} />
          {showPosition ? (
            <TextField
              select
              size="small"
              label={t("banners.form.displayPosition")}
              value={positionFilter}
              onChange={(event) => setPositionFilter(event.target.value)}
              sx={{ minWidth: 220 }}
            >
              <MenuItem value={ALL_POSITIONS}>
                {t("banners.positions.ALL")}
              </MenuItem>
              {scopePositions.map((value) => (
                <MenuItem key={value} value={value}>
                  {t(`banners.positions.${value}` as "banners.positions.HOME")}
                </MenuItem>
              ))}
            </TextField>
          ) : null}
        </Box>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t("banners.columns.preview")}</TableCell>
                <TableCell>{t("banners.columns.title")}</TableCell>
                <TableCell>{t("banners.columns.locale")}</TableCell>
                {showPosition ? (
                  <TableCell>{t("banners.columns.position")}</TableCell>
                ) : null}
                <TableCell>{t("banners.columns.linkPath")}</TableCell>
                <TableCell>{t("banners.columns.sortOrder")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell>{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filteredBanners.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columnCount} align="center">
                    {t(`${copyPrefix}.empty`)}
                  </TableCell>
                </TableRow>
              ) : (
                filteredBanners.map((banner) => {
                  const rowLocale = normalizeBannerLocale(banner.locale);
                  return (
                    <TableRow key={banner.id}>
                      <TableCell>
                        {banner.imageKey ? (
                          <Box
                            component="img"
                            src={getCachedCdnImageUrl(
                              banner.imageKey,
                              "Banner",
                              {
                                updatedAt: banner.updatedAt,
                                size: { width: 160, height: 96 },
                              },
                            )}
                            alt=""
                            sx={{
                              width: 80,
                              height: 48,
                              objectFit: "cover",
                              borderRadius: 1,
                            }}
                          />
                        ) : banner.backgroundColor ? (
                          <Box
                            sx={{
                              width: 80,
                              height: 48,
                              borderRadius: 1,
                              backgroundColor: banner.backgroundColor,
                              border: "1px solid",
                              borderColor: "divider",
                            }}
                          />
                        ) : (
                          "-"
                        )}
                      </TableCell>
                      <TableCell>
                        {bannerTitleLabel(
                          banner.title,
                          rowLocale || getPrimaryContentLanguage(),
                          t("banners.columns.textOnImage"),
                        )}
                      </TableCell>
                      <TableCell>{rowLocale}</TableCell>
                      {showPosition ? (
                        <TableCell>
                          {isAdminBannerPosition(banner.position)
                            ? t(
                                `banners.positions.${banner.position}` as "banners.positions.HOME",
                              )
                            : banner.position}
                        </TableCell>
                      ) : null}
                      <TableCell>{banner.url || "-"}</TableCell>
                      <TableCell>{banner.sortOrder ?? 0}</TableCell>
                      <TableCell>
                        <Chip
                          size="small"
                          label={
                            banner.isActive
                              ? t("common.enabled")
                              : t("common.disabled")
                          }
                          color={banner.isActive ? "success" : "default"}
                        />
                      </TableCell>
                      <TableCell>
                        <AdminNavIconButton
                          href={bannerAdminEditPath(scope, banner.id)}
                          aria-label={t("common.edit")}
                        >
                          <Edit />
                        </AdminNavIconButton>
                        <IconButton
                          color="error"
                          disabled={Boolean(deletingId)}
                          aria-label={
                            deletingId === banner.id
                              ? t("common.loading")
                              : t("common.delete")
                          }
                          onClick={() => banner.id && handleDelete(banner.id)}
                        >
                          {deletingId === banner.id ? (
                            <CircularProgress size={18} color="inherit" />
                          ) : (
                            <Delete />
                          )}
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
      <Dialog
        open={Boolean(message)}
        onClose={() => setMessage("")}
        maxWidth="xs"
        fullWidth
      >
        <DialogContent>
          <Alert severity={messageSeverity}>{message}</Alert>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setMessage("")}>{t("common.close")}</Button>
        </DialogActions>
      </Dialog>
    </AdminPage>
  );
}
