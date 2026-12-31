"use client";
import { useAdminError } from "@/components/admin/AdminErrorProvider";

import { useCallback, useEffect, useState } from "react";
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material";
import { useLocale, useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminListPagination from "@/components/admin/AdminListPagination";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import {
  ADMIN_AUDIT_ACTIONS,
  ADMIN_AUDIT_CATEGORIES,
  ADMIN_AUDIT_RESOURCE_TYPES,
  formatAuditActor,
  formatAuditOrderRef,
  prettyJson,
  shouldShowAuditResourceId,
  type AdminAuditLogItem,
} from "@/config/adminAudit";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import { useResolveAdminApiErrorMessage } from "@/lib/admin/resolveAdminApiErrorMessage";

const AUDIT_PAGE_SIZE = 50;

type ListResponse = {
  items?: AdminAuditLogItem[];
  total?: number | string;
};

export default function AdminAuditLogsPage() {
  const reportAdminError = useAdminError();
  const t = useTranslations("admin");
  const resolveError = useResolveAdminApiErrorMessage();
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;

  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<AdminAuditLogItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<AdminAuditLogItem | null>(null);

  const [category, setCategory] = useState("");
  const [action, setAction] = useState("");
  const [actorId, setActorId] = useState("");
  const [resourceType, setResourceType] = useState("");
  const [resourceId, setResourceId] = useState("");
  const [orderId, setOrderId] = useState("");

  const load = useCallback(
    async (
      pageNumber: number,
      filters?: {
        category?: string;
        action?: string;
        actorId?: string;
        resourceType?: string;
        resourceId?: string;
        orderId?: string;
      },
    ) => {
      setLoading(true);

      const nextCategory = filters?.category ?? category;
      const nextAction = filters?.action ?? action;
      const nextActorId = filters?.actorId ?? actorId;
      const nextResourceType = filters?.resourceType ?? resourceType;
      const nextResourceId = filters?.resourceId ?? resourceId;
      const nextOrderId = filters?.orderId ?? orderId;

      try {
        const { data, error } = await getGen3BrowserClient().rpc(
          "list_gen3_admin_audit",
          {
            filter_category: nextCategory || null,
            filter_action: nextAction || null,
            filter_actor: nextActorId.trim() || null,
            filter_resource_type: nextResourceType.trim() || null,
            filter_resource_id: nextResourceId.trim() || null,
            filter_order_id: nextOrderId.trim() || null,
            cursor_at: null,
            cursor_id: null,
            page_offset: (pageNumber - 1) * AUDIT_PAGE_SIZE,
            page_limit: AUDIT_PAGE_SIZE,
          },
        );
        if (error) throw new Error(error.message);
        const parsed = (data ?? {}) as ListResponse;
        const rows = (parsed.items ?? []).filter(Boolean);
        const matched = Number(parsed.total ?? rows.length);
        if (rows.length === 0 && pageNumber > 1) {
          setPage(pageNumber - 1);
          return;
        }
        setItems(rows);
        setTotal(Number.isFinite(matched) ? matched : rows.length);
      } catch (error) {
        console.error(error);
        reportAdminError(
          `${t("audit.loadFailed")}: ${resolveError(
            error instanceof Error ? error.message : undefined,
          )}`,
        );
        setItems([]);
        setTotal(0);
      } finally {
        setLoading(false);
      }
    },
    [
      action,
      actorId,
      category,
      orderId,
      resolveError,
      reportAdminError,
      resourceId,
      resourceType,
      t,
    ],
  );

  useEffect(() => {
    void load(page);
    // Filters stay out of this effect so typing does not refetch. Apply and Reset
    // call load themselves when the page number does not change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  const actionLabel = (value: string) => {
    const key = `audit.actions.${value}` as const;
    return t.has(key) ? t(key) : value;
  };

  const categoryLabel = (value: string) => {
    const key = `audit.categories.${value}` as const;
    return t.has(key) ? t(key) : value;
  };

  const resourceTypeLabel = (value: string) => {
    const key = `audit.resourceTypes.${value}` as const;
    return t.has(key) ? t(key) : value;
  };

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("audit.title")}
        subtitle={t("audit.subtitle")}
      />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "1fr",
            md: "repeat(3, minmax(0, 1fr))",
            lg: "repeat(6, minmax(0, 1fr))",
          },
          gap: 1.5,
          mb: 0.5,
        }}
      >
        <TextField
          select
          size="small"
          label={t("audit.filterCategory")}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <MenuItem value="">{t("audit.filterAll")}</MenuItem>
          {ADMIN_AUDIT_CATEGORIES.map((value) => (
            <MenuItem key={value} value={value}>
              {categoryLabel(value)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label={t("audit.filterAction")}
          value={action}
          onChange={(e) => setAction(e.target.value)}
        >
          <MenuItem value="">{t("audit.filterAll")}</MenuItem>
          {ADMIN_AUDIT_ACTIONS.map((value) => (
            <MenuItem key={value} value={value}>
              {actionLabel(value)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          label={t("audit.filterActor")}
          value={actorId}
          onChange={(e) => setActorId(e.target.value)}
        />
        <TextField
          select
          size="small"
          label={t("audit.filterResourceType")}
          value={resourceType}
          onChange={(e) => setResourceType(e.target.value)}
        >
          <MenuItem value="">{t("audit.filterAll")}</MenuItem>
          {ADMIN_AUDIT_RESOURCE_TYPES.map((value) => (
            <MenuItem key={value} value={value}>
              {resourceTypeLabel(value)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          size="small"
          label={t("audit.filterResourceId")}
          value={resourceId}
          onChange={(e) => setResourceId(e.target.value)}
        />
        <TextField
          size="small"
          label={t("audit.filterOrderId")}
          value={orderId}
          onChange={(e) => setOrderId(e.target.value)}
        />
      </Box>
      <Box
        sx={{
          color: "text.secondary",
          fontSize: 12,
          mb: 2,
          lineHeight: 1.5,
        }}
      >
        {t("audit.filterActorHelper")} {t("audit.filterResourceIdHelper")}
      </Box>

      <Box sx={{ display: "flex", gap: 1, mb: 2 }}>
        <Button
          variant="contained"
          onClick={() => {
            if (page === 1) void load(1);
            else setPage(1);
          }}
        >
          {t("audit.applyFilters")}
        </Button>
        <Button
          variant="outlined"
          onClick={() => {
            setCategory("");
            setAction("");
            setActorId("");
            setResourceType("");
            setResourceId("");
            setOrderId("");
            if (page === 1) {
              void load(1, {
                category: "",
                action: "",
                actorId: "",
                resourceType: "",
                resourceId: "",
                orderId: "",
              });
            } else setPage(1);
          }}
        >
          {t("audit.resetFilters")}
        </Button>
      </Box>

      {loading ? (
        <AdminLoading variant="section" />
      ) : items.length === 0 ? (
        <Box sx={{ py: 6, textAlign: "center", color: "text.secondary" }}>
          {t("audit.empty")}
        </Box>
      ) : (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{t("audit.colTime")}</TableCell>
                <TableCell>{t("audit.colActor")}</TableCell>
                <TableCell>{t("audit.colAction")}</TableCell>
                <TableCell>{t("audit.colCategory")}</TableCell>
                <TableCell>{t("audit.colResource")}</TableCell>
                <TableCell>{t("audit.colSummary")}</TableCell>
                <TableCell>{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id} hover>
                  <TableCell>
                    {item.occurredAt
                      ? formatAdminDate(item.occurredAt, adminLang)
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <div>{formatAuditActor(item)}</div>
                    <Chip
                      size="small"
                      label={item.actorType}
                      sx={{ mt: 0.5 }}
                    />
                  </TableCell>
                  <TableCell>{actionLabel(item.action)}</TableCell>
                  <TableCell>{categoryLabel(item.category)}</TableCell>
                  <TableCell>
                    {(() => {
                      const orderRef = formatAuditOrderRef(item);
                      if (item.resourceType === "Order" && orderRef) {
                        return (
                          <Box sx={{ fontSize: 12, wordBreak: "break-all" }}>
                            {t("audit.orderId")}: {orderRef}
                          </Box>
                        );
                      }
                      return (
                        <>
                          <div>{resourceTypeLabel(item.resourceType)}</div>
                          {shouldShowAuditResourceId(item) ? (
                            <Box
                              component="code"
                              sx={{ fontSize: 12, wordBreak: "break-all" }}
                            >
                              {item.resourceId}
                            </Box>
                          ) : null}
                          {orderRef ? (
                            <Box
                              sx={{
                                fontSize: 12,
                                mt: shouldShowAuditResourceId(item) ? 0.5 : 0,
                                wordBreak: "break-all",
                              }}
                            >
                              {t("audit.orderId")}: {orderRef}
                            </Box>
                          ) : null}
                        </>
                      );
                    })()}
                  </TableCell>
                  <TableCell>{item.summary}</TableCell>
                  <TableCell>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => setSelected(item)}
                      sx={{
                        bgcolor: "rgba(25, 118, 210, 0.08)",
                        borderColor: "rgba(25, 118, 210, 0.35)",
                        color: "primary.main",
                        "&:hover": {
                          bgcolor: "rgba(25, 118, 210, 0.14)",
                          borderColor: "primary.main",
                        },
                      }}
                    >
                      {t("audit.viewDetail")}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          <Box sx={{ px: 2, pb: 2 }}>
            <AdminListPagination
              page={page}
              pageSize={AUDIT_PAGE_SIZE}
              total={total}
              disabled={loading}
              onPageChange={setPage}
            />
          </Box>
        </TableContainer>
      )}

      <Dialog
        open={!!selected}
        onClose={() => setSelected(null)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>{t("audit.detailTitle")}</DialogTitle>
        <DialogContent dividers>
          {selected ? (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <div>
                <strong>{t("audit.colSummary")}:</strong> {selected.summary}
              </div>
              <div>
                <strong>{t("audit.colActor")}:</strong>{" "}
                {formatAuditActor(selected)} ({selected.actorType})
              </div>
              <div>
                <strong>{t("audit.before")}</strong>
                <pre
                  style={{
                    margin: "8px 0 0",
                    padding: 12,
                    background: "rgba(0,0,0,0.04)",
                    borderRadius: 8,
                    overflow: "auto",
                    fontSize: 12,
                  }}
                >
                  {prettyJson(selected.before)}
                </pre>
              </div>
              <div>
                <strong>{t("audit.after")}</strong>
                <pre
                  style={{
                    margin: "8px 0 0",
                    padding: 12,
                    background: "rgba(0,0,0,0.04)",
                    borderRadius: 8,
                    overflow: "auto",
                    fontSize: 12,
                  }}
                >
                  {prettyJson(selected.after)}
                </pre>
              </div>
              <div>
                <strong>{t("audit.metadata")}</strong>
                <pre
                  style={{
                    margin: "8px 0 0",
                    padding: 12,
                    background: "rgba(0,0,0,0.04)",
                    borderRadius: 8,
                    overflow: "auto",
                    fontSize: 12,
                  }}
                >
                  {prettyJson(selected.metadata)}
                </pre>
              </div>
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>{t("common.close")}</Button>
        </DialogActions>
      </Dialog>
    </AdminPage>
  );
}
