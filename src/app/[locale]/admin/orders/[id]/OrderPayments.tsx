"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Chip,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import {
  listAdminGen3OrderPayments,
  resolveAdminGen3PaymentReview,
  type AdminOrderPayment,
} from "@/lib/admin/gen3Orders";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import { formatMoney } from "@/utils/money";
import AdminFormSection from "@/components/admin/AdminFormSection";

export default function OrderPayments({ orderId }: { orderId: string }) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const language = isAdminUiLang(locale) ? locale : DEFAULT_ADMIN_UI_LANG;
  const [rows, setRows] = useState<AdminOrderPayment[]>([]);
  const [selected, setSelected] = useState<AdminOrderPayment | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let loading = false;
    async function refresh() {
      if (loading) return;
      loading = true;
      try {
        const next = await listAdminGen3OrderPayments(orderId);
        if (active) {
          setRows(next);
          setFailed(false);
        }
      } catch {
        if (active) setFailed(true);
      } finally {
        loading = false;
      }
    }
    void refresh();
    const interval = window.setInterval(() => void refresh(), 30_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [orderId, revision]);

  async function resolve() {
    if (!selected || saving) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await resolveAdminGen3PaymentReview(orderId, selected, note);
      setSelected(null);
      setRevision((value) => value + 1);
    } catch {
      setSaveFailed(true);
    } finally {
      setSaving(false);
    }
  }

  if (!rows.length && !failed) return null;
  return (
    <AdminFormSection title={t("orders.gen3Payments.title")}>
      {failed && <AdminErrorDialog message={t("common.loadFailed")} />}
      {!!rows.length && (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{t("orders.gen3Payments.receivedAt")}</TableCell>
              <TableCell>{t("orders.gen3Payments.reference")}</TableCell>
              <TableCell>{t("common.amount")}</TableCell>
              <TableCell>{t("common.status")}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={JSON.stringify([row.provider, row.paymentReference])}
              >
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  {formatAdminDate(row.receivedAt, language)}
                </TableCell>
                <TableCell sx={{ overflowWrap: "anywhere" }}>
                  {row.provider} · {row.paymentReference}
                </TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  {formatMoney(Number(row.amount), row.currency, locale)}
                </TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    color={
                      row.disposition === "APPLIED" || row.reviewedAt
                        ? "success"
                        : "warning"
                    }
                    label={t(`orders.gen3Payments.${row.disposition}`)}
                  />
                  {row.reviewedAt ? (
                    <Typography component="div" variant="caption">
                      {t("orders.gen3Payments.reviewed")} ·{" "}
                      {formatAdminDate(row.reviewedAt, language)} ·{" "}
                      {row.reviewedBy}
                      {row.reviewNote && (
                        <Typography
                          variant="body2"
                          sx={{ overflowWrap: "anywhere" }}
                        >
                          {row.reviewNote}
                        </Typography>
                      )}
                    </Typography>
                  ) : (
                    row.disposition !== "APPLIED" && (
                      <Button
                        size="small"
                        onClick={() => {
                          setNote("");
                          setSaveFailed(false);
                          setSelected(row);
                        }}
                      >
                        {t("orders.gen3Payments.markReviewed")}
                      </Button>
                    )
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Dialog
        open={Boolean(selected)}
        onClose={() => {
          if (!saving) setSelected(null);
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>{t("orders.gen3Payments.markReviewed")}</DialogTitle>
        <DialogContent>
          {saveFailed && (
            <AdminErrorDialog
              message={t("common.operationFailed")}
              onClose={() => setSaveFailed(false)}
            />
          )}
          <Typography sx={{ mb: 2 }}>
            {t("orders.gen3Payments.reviewHint")}
          </Typography>
          <TextField
            fullWidth
            multiline
            minRows={2}
            label={t("orders.gen3Payments.reviewNote")}
            value={note}
            disabled={saving}
            onChange={(event) => setNote(event.target.value)}
            slotProps={{ htmlInput: { maxLength: 1000 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button disabled={saving} onClick={() => setSelected(null)}>
            {t("common.cancel")}
          </Button>
          <Button disabled={saving} onClick={() => void resolve()}>
            {t("orders.gen3Payments.markReviewed")}
          </Button>
        </DialogActions>
      </Dialog>
    </AdminFormSection>
  );
}
