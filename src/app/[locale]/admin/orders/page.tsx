"use client";
import { useAdminError } from "@/components/admin/AdminErrorProvider";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useSearchParams } from "next/navigation";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Box,
  Button,
  Chip,
  Checkbox,
  FormControlLabel,
  IconButton,
  TextField,
  MenuItem,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { Visibility, Archive, Unarchive } from "@mui/icons-material";
import { useLocale, useTranslations } from "next-intl";

import {
  getOrderStatusLabel,
  getPaymentStatusLabel,
} from "@/config/orderStatus";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  adminUiLangToOrderStatusLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import AdminPage from "@/components/admin/AdminPage";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";

import AdminListPagination from "@/components/admin/AdminListPagination";
import {
  ADMIN_ORDER_PAGE_SIZE,
  listAdminGen3Orders,
  setAdminGen3OrderArchived,
  type AdminOrderListRow,
} from "@/lib/admin/gen3Orders";
import {
  GEN3_PAYMENT_STATUSES,
  type Gen3PaymentStatus,
} from "@/lib/commerce/gen3OrderStatus";

const getOrderStatusColor = (
  status: string,
): "default" | "primary" | "success" | "error" | "warning" => {
  switch (status) {
    case "PENDING_PAYMENT":
      return "default";
    case "PROCESSING":
    case "DELIVERED":
    case "COMPLETED":
      return "success";
    case "SHIPPED":
      return "primary";
    case "PARTIALLY_SHIPPED":
      return "warning";
    case "CANCELLED":
      return "error";
    default:
      return "default";
  }
};

export default function OrderList() {
  const reportAdminError = useAdminError();
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const orderStatusLang = adminUiLangToOrderStatusLang(adminLang);
  const searchParams = useSearchParams();
  const [orders, setOrders] = useState<AdminOrderListRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const requestId = useRef(0);
  const [loading, setLoading] = useState(true);
  const [reviewOnly, setReviewOnly] = useState(
    searchParams.get("paymentReview") === "true",
  );
  const [statusFilter, setStatusFilter] = useState<Gen3PaymentStatus | "ALL">(
    "ALL",
  );
  const [view, setView] = useState<"active" | "archived">(
    searchParams.get("view") === "archived" ? "archived" : "active",
  );

  const loadOrders = useCallback(
    async (pageNumber: number) => {
      const request = ++requestId.current;
      setLoadFailed(false);
      setLoading(true);
      try {
        const result = await listAdminGen3Orders(
          pageNumber - 1,
          view === "archived",
          statusFilter === "ALL" ? undefined : statusFilter,
          reviewOnly,
        );
        if (request !== requestId.current) return;
        if (result.items.length === 0 && pageNumber > 1) {
          setPage(pageNumber - 1);
          return;
        }
        setOrders(result.items);
        setTotal(result.total);
      } catch (error) {
        if (request === requestId.current) setLoadFailed(true);
        console.error("Failed to load orders:", error);
      } finally {
        if (request === requestId.current) setLoading(false);
      }
    },
    [view, statusFilter, reviewOnly],
  );

  const handleArchiveToggle = async (order: AdminOrderListRow) => {
    const isArchived = order.archived_at !== null;
    const message = isArchived
      ? t("orders.confirmRestore", { orderNumber: order.order_number })
      : t("orders.confirmArchive", { orderNumber: order.order_number });
    if (!window.confirm(message)) return;

    try {
      await setAdminGen3OrderArchived(order.id, !isArchived);
      await loadOrders(page);
    } catch (error) {
      console.error(error);
      reportAdminError(t("common.operationFailed"));
    }
  };

  useEffect(() => {
    void loadOrders(page);
    return () => {
      requestId.current += 1;
    };
  }, [loadOrders, page]);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("orders.title")}
        actions={
          <Box
            sx={{
              display: "flex",
              gap: 2,
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <ToggleButtonGroup
              size="small"
              exclusive
              value={view}
              onChange={(_, v) => {
                if (!v) return;
                setView(v);
                setPage(1);
              }}
            >
              <ToggleButton value="active">
                {t("orders.activeOrders")}
              </ToggleButton>
              <ToggleButton value="archived">
                {t("orders.archivedOrders")}
              </ToggleButton>
            </ToggleButtonGroup>
            <FormControlLabel
              control={
                <Checkbox
                  size="small"
                  checked={reviewOnly}
                  onChange={(_, checked) => {
                    setReviewOnly(checked);
                    setPage(1);
                  }}
                />
              }
              label={t("orders.gen3Payments.reviewFilter")}
            />
            <TextField
              select
              size="small"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as Gen3PaymentStatus | "ALL");
                setPage(1);
              }}
              sx={{ minWidth: 150 }}
            >
              <MenuItem value="ALL">{t("orders.allStatuses")}</MenuItem>
              {GEN3_PAYMENT_STATUSES.map((status) => (
                <MenuItem key={status} value={status}>
                  {status === "PAID"
                    ? getPaymentStatusLabel("PAID", orderStatusLang)
                    : status === "EXPIRED"
                      ? t("orders.gen3Expired")
                      : getOrderStatusLabel(status, orderStatusLang)}
                </MenuItem>
              ))}
            </TextField>
          </Box>
        }
      />

      {loading && orders.length === 0 ? (
        <AdminLoading variant="section" />
      ) : (
        <Paper sx={{ p: 2 }}>
          {loadFailed && (
            <AdminErrorDialog
              message={t("common.loadFailed")}
              action={
                <Button onClick={() => void loadOrders(page)}>
                  {t("common.retry")}
                </Button>
              }
            />
          )}
          <TableContainer>
            <Table size="small" sx={{ tableLayout: "auto" }}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {t("common.createdAt")}
                  </TableCell>
                  <TableCell>{t("common.user")}</TableCell>
                  <TableCell>{t("orders.gen3OrderId")}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    {t("common.amount")}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {t("common.status")}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: "nowrap" }}>
                    {t("orders.paymentStatusLabel")}
                  </TableCell>
                  <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                    {t("common.actions")}
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {!loading && !loadFailed && orders.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} align="center">
                      {t("orders.emptyList")}
                    </TableCell>
                  </TableRow>
                )}
                {orders.map((order) => (
                  <TableRow
                    key={order.id}
                    sx={order.archived_at ? { opacity: 0.75 } : undefined}
                  >
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      {formatAdminDate(order.created_at, adminLang)}
                    </TableCell>
                    <TableCell>
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 1,
                          minWidth: 0,
                        }}
                      >
                        <Typography
                          variant="body2"
                          noWrap
                          title={order.owner_email ?? undefined}
                          sx={{ maxWidth: 260 }}
                        >
                          {order.is_guest
                            ? t("orders.guestPurchase")
                            : order.owner_email || "—"}
                        </Typography>
                        {order.archived_at && (
                          <Chip
                            label={t("orders.archivedChip")}
                            size="small"
                            variant="outlined"
                          />
                        )}
                      </Box>
                    </TableCell>
                    <TableCell>{order.order_number}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                      {order.currency} {order.total.toFixed(2)}
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      <Chip
                        label={t(
                          `orders.gen3Fulfillment.${order.fulfillment_status}`,
                        )}
                        color={getOrderStatusColor(
                          order.fulfillment_status === "FULFILLED"
                            ? "COMPLETED"
                            : order.fulfillment_status,
                        )}
                        size="small"
                      />
                    </TableCell>
                    <TableCell sx={{ whiteSpace: "nowrap" }}>
                      <Chip
                        size="small"
                        color={order.status === "PAID" ? "success" : "default"}
                        label={
                          order.status === "PAID"
                            ? getPaymentStatusLabel("PAID", orderStatusLang)
                            : order.status === "EXPIRED"
                              ? t("orders.gen3Expired")
                              : getOrderStatusLabel(
                                  order.status,
                                  orderStatusLang,
                                )
                        }
                      />
                      {order.payment_review_count > 0 && (
                        <Chip
                          size="small"
                          color="warning"
                          sx={{ ml: 1 }}
                          label={t("orders.gen3Payments.reviewCount", {
                            count: order.payment_review_count,
                          })}
                        />
                      )}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
                      <AdminNavIconButton
                        href={`/orders/${order.id}`}
                        title={t("orders.viewDetail")}
                        aria-label={t("orders.viewDetail")}
                      >
                        <Visibility />
                      </AdminNavIconButton>
                      <IconButton
                        color={view === "archived" ? "primary" : "warning"}
                        onClick={() => handleArchiveToggle(order)}
                        title={
                          view === "archived"
                            ? t("orders.restoreOrder")
                            : t("orders.archiveOrder")
                        }
                      >
                        {view === "archived" ? <Unarchive /> : <Archive />}
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <AdminListPagination
            page={page}
            pageSize={ADMIN_ORDER_PAGE_SIZE}
            total={total}
            disabled={loading}
            onPageChange={setPage}
          />
        </Paper>
      )}
    </AdminPage>
  );
}

export const dynamic = "force-dynamic";
