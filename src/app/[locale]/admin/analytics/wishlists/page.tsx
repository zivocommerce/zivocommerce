"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import {
  Paper,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  IconButton,
  Tooltip,
  Box,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
} from "@mui/material";
import { Visibility } from "@mui/icons-material";
import { getCdnImageUrl } from "@/utils/cdn";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  adminUiLangToContentLang,
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import { getLineAvailability } from "@/lib/admin/cartWishlistAvailability";

import { useAdminShopperLists } from "@/hooks/useAdminShopperLists";
import { SHOPPER_LIST_PAGE_SIZE } from "@/lib/admin/gen3ShopperLists";
import { formatMoney } from "@/utils/money";
import { formatVariantAttributes, resolveLocalizedText } from "@/i18n/locales";

export default function WishlistManagement() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const state = useAdminShopperLists("wishlist");
  const { summaries, selected, details } = state;
  const contentLang = adminUiLangToContentLang(adminLang);

  return (
    <AdminPage>
      <AdminPageHeader title={t("users.wishlistsTitle")} />

      <Paper sx={{ p: 2 }}>
        <Box
          sx={{
            display: "flex",
            flexWrap: "wrap",
            gap: 2,
            mb: 2,
            alignItems: "center",
          }}
        >
          <TextField
            size="small"
            label={t("common.email")}
            value={state.search}
            onChange={(e) => state.setSearch(e.target.value)}
            slotProps={{ htmlInput: { maxLength: 256 } }}
            sx={{ minWidth: 260 }}
          />
          <Box component="span" sx={{ color: "text.secondary", fontSize: 14 }}>
            {t("users.showingCount", {
              filtered: summaries?.matched ?? 0,
              total: summaries?.total ?? 0,
            })}
          </Box>
        </Box>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t("common.email")}</TableCell>
                <TableCell>{t("users.lastActivity")}</TableCell>
                <TableCell>{t("users.itemCount")}</TableCell>
                <TableCell align="right">{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {state.loading ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    <AdminLoading variant="inline" />
                  </TableCell>
                </TableRow>
              ) : state.listFailed ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    <AdminErrorDialog message={t("common.loadFailed")} />
                  </TableCell>
                </TableRow>
              ) : !summaries?.total ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    {t("users.emptyWishlists")}
                  </TableCell>
                </TableRow>
              ) : summaries.items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    {t("users.noSearchMatch")}
                  </TableCell>
                </TableRow>
              ) : (
                summaries.items.map((userWishlist) => {
                  return (
                    <TableRow key={userWishlist.owner}>
                      <TableCell>
                        {userWishlist.email || t("users.unknownEmail")}
                      </TableCell>
                      <TableCell>
                        {userWishlist.lastActivity
                          ? formatAdminDate(
                              userWishlist.lastActivity,
                              adminLang,
                            )
                          : "-"}
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={userWishlist.itemCount}
                          size="small"
                          color="secondary"
                        />
                      </TableCell>
                      <TableCell align="right">
                        <Tooltip title={t("users.viewDetail")}>
                          <IconButton
                            color="primary"
                            onClick={() => state.select(userWishlist)}
                          >
                            <Visibility />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
        {(summaries?.matched ?? 0) > SHOPPER_LIST_PAGE_SIZE && (
          <TablePagination
            component="div"
            count={summaries?.matched ?? 0}
            page={state.page}
            onPageChange={(_, nextPage) => state.setPage(nextPage)}
            rowsPerPage={SHOPPER_LIST_PAGE_SIZE}
            rowsPerPageOptions={[SHOPPER_LIST_PAGE_SIZE]}
            labelRowsPerPage={t("common.rowsPerPage")}
          />
        )}
      </Paper>

      <Dialog
        open={Boolean(selected)}
        onClose={() => state.select(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          {t("users.wishlistDialogTitle", {
            email: selected?.email ?? t("users.unknownEmail"),
          })}
        </DialogTitle>
        <DialogContent>
          {state.detailFailed ? (
            <p role="alert">{t("common.failed")}</p>
          ) : !details ? (
            <AdminLoading variant="section" />
          ) : (
            <TableContainer>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell>{t("common.product")}</TableCell>
                    <TableCell>{t("orders.variant")}</TableCell>
                    <TableCell>{t("orders.unitPrice")}</TableCell>
                    <TableCell>{t("common.note")}</TableCell>
                    <TableCell>{t("users.addedAt")}</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {details.map((item) => {
                    const price = item.variant.price;
                    const availability = getLineAvailability(
                      item.product,
                      item.variant,
                    );
                    const productName = resolveLocalizedText(
                      item.product.name,
                      contentLang,
                    );
                    const displayName = productName || item.productSlug;
                    return (
                      <TableRow key={item.id}>
                        <TableCell>
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 1,
                            }}
                          >
                            {item.product?.imageKeys?.[0] && (
                              <Image
                                src={getCdnImageUrl(
                                  item.product.imageKeys[0],
                                  displayName,
                                )}
                                alt={displayName}
                                width={40}
                                height={40}
                                style={{
                                  objectFit: "cover",
                                }}
                              />
                            )}
                            <span>{displayName}</span>
                            {availability === "soldOut" ? (
                              <Chip
                                size="small"
                                color="error"
                                label={t("users.lineSoldOut")}
                              />
                            ) : availability === "unavailable" ? (
                              <Chip
                                size="small"
                                color="default"
                                label={t("users.lineUnavailable")}
                              />
                            ) : null}
                          </Box>
                        </TableCell>
                        <TableCell>
                          {formatVariantAttributes(
                            item.variant.attributes,
                            contentLang,
                          ) || item.variant.sku}
                        </TableCell>
                        <TableCell>
                          {formatMoney(price, item.currency)}
                        </TableCell>
                        <TableCell>{item.note || "-"}</TableCell>
                        <TableCell>
                          {formatAdminDate(item.addedAt, adminLang)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => state.select(null)}>
            {t("common.close")}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
