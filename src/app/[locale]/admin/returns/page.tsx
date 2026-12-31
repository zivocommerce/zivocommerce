"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useEffect, useState } from "react";
import {
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material";
import { useTranslations } from "next-intl";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import AdminListPagination from "@/components/admin/AdminListPagination";
import {
  listAdminGen3Returns,
  type Gen3ReturnRow,
  type Gen3ReturnStatus,
} from "@/lib/returns/gen3Returns";
import { formatMoney } from "@/utils/money";

const STATUSES = [
  "PENDING",
  "AWAITING_RETURN",
  "RETURN_RECEIVED",
  "REJECTED",
  "CANCELLED",
] as const;

export default function AdminReturnListPage() {
  const t = useTranslations("admin");
  const [status, setStatus] = useState<Gen3ReturnStatus | "">("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<{
    rows: Gen3ReturnRow[];
    total: number;
    pageSize: number;
  } | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setResult(null);
    setError(false);
    void listAdminGen3Returns((page - 1) * 30, status || undefined)
      .then((next) => {
        if (!active) return;
        if (next.rows.length === 0 && page > 1) {
          setPage(page - 1);
          return;
        }
        setResult(next);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [page, status]);

  return (
    <AdminPage>
      <AdminPageHeader
        title={t("returns.title")}
        actions={
          <TextField
            select
            size="small"
            label={t("returns.statusFilter")}
            value={status}
            sx={{ minWidth: 160 }}
            onChange={(event) => {
              setStatus(event.target.value as Gen3ReturnStatus | "");
              setPage(1);
            }}
          >
            <MenuItem value="">{t("orders.allStatuses")}</MenuItem>
            {STATUSES.map((entry) => (
              <MenuItem value={entry} key={entry}>
                {t(`returns.statusLabels.${entry}`)}
              </MenuItem>
            ))}
          </TextField>
        }
      />
      {error ? (
        <AdminErrorDialog message={t("common.loadFailed")} />
      ) : !result ? (
        <AdminLoading />
      ) : (
        <Paper sx={{ p: 2, overflow: "auto" }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{t("returns.returnNumber")}</TableCell>
                <TableCell>{t("returns.linkedOrder")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell align="right">{t("returns.returnValue")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {result.rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <AdminNavButton href={`/returns/${row.id}`}>
                      {row.return_number}
                    </AdminNavButton>
                  </TableCell>
                  <TableCell>
                    <AdminNavButton href={`/orders/${row.order_id}`}>
                      {row.order?.order_number || row.order_id}
                    </AdminNavButton>
                  </TableCell>
                  <TableCell>
                    {t(`returns.statusLabels.${row.status}`)}
                  </TableCell>
                  <TableCell align="right">
                    {formatMoney(row.requested_amount, row.currency)}
                  </TableCell>
                </TableRow>
              ))}
              {result.rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    {t("returns.emptyList")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
          <AdminListPagination
            page={page}
            pageSize={result.pageSize}
            total={result.total}
            onPageChange={setPage}
          />
        </Paper>
      )}
    </AdminPage>
  );
}
