"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useEffect, useRef, useState } from "react";
import {
  Chip,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminFormSection from "@/components/admin/AdminFormSection";
import { useLocale, useTranslations } from "next-intl";
import {
  getGen3AdminMailMessage,
  listGen3AdminOrderEmails,
  type AdminOrderEmailRow,
} from "@/lib/admin/gen3AdminMailbox";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import EmailMessagePreviewDialog, {
  type EmailMessageRow,
} from "@/components/admin/email/EmailMessagePreviewDialog";
import { classifyEmailIssue } from "@/lib/admin/emailUiMessage";

export default function OrderEmails({
  orderId,
  refreshKey,
}: {
  orderId: string;
  refreshKey: string;
}) {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState<AdminOrderEmailRow[]>([]);
  const [failed, setFailed] = useState(false);
  const [bodyLoading, setBodyLoading] = useState(false);
  const [bodyError, setBodyError] = useState("");
  const previewRequest = useRef(0);
  const [selected, setSelected] = useState<EmailMessageRow | null>(null);

  useEffect(() => {
    let cancelled = false;
    let fetching = false;
    async function load() {
      if (fetching) return;
      fetching = true;
      try {
        const items = await listGen3AdminOrderEmails(orderId);
        if (!cancelled) {
          setRows(items);
          setFailed(false);
        }
      } catch {
        if (!cancelled) setFailed(true);
      } finally {
        fetching = false;
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    const timer = window.setInterval(() => void load(), 30_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [orderId, refreshKey]);

  async function open(row: AdminOrderEmailRow) {
    if (!row.hasMessage) return;
    const id = ++previewRequest.current;
    setSelected(row);
    setBodyLoading(true);
    setBodyError("");
    try {
      const detail = await getGen3AdminMailMessage("OUTBOUND", row.id);
      if (!detail) throw new Error();
      if (id === previewRequest.current) setSelected({ ...row, ...detail });
    } catch {
      if (id === previewRequest.current)
        setBodyError(t("email.loadMessageFailed"));
    } finally {
      if (id === previewRequest.current) setBodyLoading(false);
    }
  }

  return (
    <AdminFormSection
      title={t("email.orderEmailsTitle")}
      titleHint={t("email.orderEmailsIntro")}
    >
      {failed && <AdminErrorDialog message={t("email.loadFailed")} />}
      {loading ? (
        <AdminLoading variant="section" />
      ) : rows.length === 0 && !failed ? (
        <Typography color="text.secondary">
          {t("email.orderEmailsEmpty")}
        </Typography>
      ) : rows.length > 0 ? (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{t("email.when")}</TableCell>
              <TableCell>{t("email.to")}</TableCell>
              <TableCell>{t("email.subject")}</TableCell>
              <TableCell>{t("common.status")}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.id}
                hover
                sx={{ cursor: row.hasMessage ? "pointer" : "default" }}
                onClick={() => void open(row)}
              >
                <TableCell>
                  {row.sentAt || row.createdAt
                    ? formatAdminDate(row.sentAt || row.createdAt, adminLang)
                    : "—"}
                </TableCell>
                <TableCell>{row.toAddress || "—"}</TableCell>
                <TableCell>{row.subject || "—"}</TableCell>
                <TableCell>
                  <Chip
                    size="small"
                    label={row.status || "—"}
                    color={
                      row.status === "FAILED"
                        ? "error"
                        : row.status === "SENT"
                          ? "success"
                          : "info"
                    }
                  />
                  {row.errorMessage ? (
                    <Typography
                      variant="caption"
                      color="error"
                      sx={{ mt: 0.5, display: "block" }}
                    >
                      {classifyEmailIssue(row.errorMessage) === "notConfigured"
                        ? t("email.notConfigured")
                        : classifyEmailIssue(row.errorMessage) === "auth"
                          ? t("email.smtpAuthHint")
                          : t("email.sendFailed")}
                    </Typography>
                  ) : null}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      ) : null}
      <EmailMessagePreviewDialog
        message={selected}
        bodyLoading={bodyLoading}
        bodyError={bodyError}
        onClose={() => {
          previewRequest.current++;
          setSelected(null);
        }}
      />
    </AdminFormSection>
  );
}
