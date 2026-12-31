"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { StoreTime } from "@/components/StoreTime";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Box, Button, Paper, TextField, Typography } from "@mui/material";
import AdminPage from "@/components/admin/AdminPage";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import AdminNavButton from "@/components/admin/AdminNavButton";
import {
  getGen3Return,
  updateGen3Return,
  type Gen3ReturnDetail,
} from "@/lib/returns/gen3Returns";
import { getReturnReasonLabel } from "@/config/returnReasons";
import { localeToLang, resolveLocalizedText } from "@/i18n/locales";
import {
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import { formatMoney } from "@/utils/money";

export default function AdminReturnDetail() {
  const t = useTranslations("admin");
  const locale = useLocale();
  const language = isAdminUiLang(locale) ? locale : DEFAULT_ADMIN_UI_LANG;
  const { id } = useParams<{ id: string }>();
  const [entry, setEntry] = useState<Gen3ReturnDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void getGen3Return(id)
      .then((row) => {
        if (active) setEntry(row);
      })
      .catch(() => {
        if (active) setError(t("common.loadFailed"));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, t]);

  async function review(action: "APPROVE" | "REJECT" | "RECEIVE") {
    if (busy) return;
    if (action === "REJECT" && !note.trim()) {
      setError(t("returns.fillRejectReason"));
      return;
    }
    setBusy(true);
    setError("");
    try {
      await updateGen3Return(
        id,
        action,
        action === "REJECT" ? note : undefined,
      );
      setEntry(await getGen3Return(id));
      setNote("");
    } catch {
      setError(t("common.operationFailed"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AdminPage>
      <AdminPageHeader
        title={
          entry
            ? t("returns.detailTitle", { returnNumber: entry.return_number })
            : t("returns.title")
        }
        actions={
          <AdminNavButton href="/returns">
            {t("returns.backToList")}
          </AdminNavButton>
        }
      />
      {error && (
        <AdminErrorDialog message={error} onClose={() => setError("")} />
      )}
      {loading ? (
        <AdminLoading />
      ) : !entry ? (
        <Typography>{t("returns.notFound")}</Typography>
      ) : (
        <Box sx={{ display: "grid", gap: 2 }}>
          <Paper sx={{ p: 2 }}>
            <AdminNavButton href={`/orders/${entry.order_id}`}>
              {t("returns.linkedOrder")}{" "}
              {entry.order?.order_number || entry.order_id}
            </AdminNavButton>
            <Typography>
              {t("returns.statusLabelField")}{" "}
              {t(`returns.statusLabels.${entry.status}`)}
            </Typography>
            <Typography>
              {t("returns.reasonLabel")}{" "}
              {getReturnReasonLabel(entry.reason, language)}
            </Typography>
            {entry.detail && <Typography>{entry.detail}</Typography>}
            <Typography>
              {t("returns.returnValue")}{" "}
              {formatMoney(entry.requested_amount, entry.currency)}
            </Typography>
            {entry.commerce_return_items.map((item) => (
              <Typography key={item.variant_id}>
                {resolveLocalizedText(
                  item.product_name,
                  localeToLang(language),
                ) || item.sku}{" "}
                · {item.sku} × {item.quantity}
              </Typography>
            ))}
          </Paper>
          <Paper sx={{ p: 2, display: "grid", gap: 2 }}>
            <Typography variant="h6">{t("returns.actionsTitle")}</Typography>
            {entry.status === "PENDING" ? (
              <>
                <TextField
                  label={t("returns.rejectReasonInput")}
                  value={note}
                  slotProps={{ htmlInput: { maxLength: 2000 } }}
                  onChange={(event) => setNote(event.target.value)}
                />
                <Box sx={{ display: "flex", gap: 2 }}>
                  <Button
                    variant="contained"
                    disabled={busy}
                    onClick={() => void review("APPROVE")}
                  >
                    {t("returns.actionApproveAwaitReturn")}
                  </Button>
                  <Button
                    color="error"
                    disabled={busy}
                    onClick={() => void review("REJECT")}
                  >
                    {t("returns.actionReject")}
                  </Button>
                </Box>
              </>
            ) : entry.status === "AWAITING_RETURN" ? (
              <Button
                variant="contained"
                disabled={busy}
                onClick={() => void review("RECEIVE")}
              >
                {t("returns.actionConfirmReturnReceived")}
              </Button>
            ) : (
              <Typography>
                {entry.status === "RETURN_RECEIVED"
                  ? t("returns.externalRefund")
                  : t("returns.noActions")}
              </Typography>
            )}
          </Paper>
          <Paper sx={{ p: 2 }}>
            <Typography variant="h6">{t("returns.statusHistory")}</Typography>
            {entry.commerce_return_events.map((event) => (
              <Typography key={event.id}>
                {t(`returns.statusLabels.${event.status}`)} ·{" "}
                <StoreTime value={event.created_at} />
                {event.note ? ` · ${event.note}` : ""}
              </Typography>
            ))}
          </Paper>
        </Box>
      )}
    </AdminPage>
  );
}
