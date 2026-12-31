"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MutableRefObject,
} from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  Alert,
  Box,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminListPagination from "@/components/admin/AdminListPagination";
import {
  ADMIN_MAIL_PAGE_SIZE,
  getGen3AdminMailMessage,
  listGen3AdminMail,
  markGen3InboxRead,
} from "@/lib/admin/gen3AdminMailbox";
import { notifyInboundEmailsRead } from "@/hooks/useUnreadInboundEmails";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";
import EmailMessagePreviewDialog, {
  type EmailMessageRow,
} from "./EmailMessagePreviewDialog";
import { useEmailSetupReady } from "./EmailSetupContext";
import { classifyEmailIssue } from "@/lib/admin/emailUiMessage";

export type { EmailMessageRow };

export type EmailMarkAllHandle = {
  run: () => void;
};

type Props = {
  direction: "INBOUND" | "OUTBOUND";
  markAllHandle?: MutableRefObject<EmailMarkAllHandle | null>;
  onMarkingAllChange?: (marking: boolean) => void;
};

export default function EmailMessageList({
  direction,
  markAllHandle,
  onMarkingAllChange,
}: Props) {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;
  const mailReady = useEmailSetupReady();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [rows, setRows] = useState<EmailMessageRow[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState<EmailMessageRow | null>(null);
  const [bodyLoading, setBodyLoading] = useState(false);
  const [bodyError, setBodyError] = useState("");
  const markingAllRef = useRef(false);
  const openRequest = useRef(0);

  const formatWhen = (row: EmailMessageRow) => {
    const raw = row.receivedAt || row.sentAt || row.createdAt;
    if (!raw) return "—";
    // Outbox: date only; inbox keeps date+time for triage.
    if (direction === "OUTBOUND") {
      return formatAdminDate(raw, adminLang, {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      });
    }
    return formatAdminDate(raw, adminLang);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await listGen3AdminMail(direction, page - 1);
      if (result.items.length === 0 && page > 1) {
        setPage(page - 1);
        return;
      }
      setRows(result.items);
      setTotal(result.total);
    } catch (err) {
      const raw = err instanceof Error ? err.message : String(err);
      setError(
        mailReady === false || classifyEmailIssue(raw) === "notConfigured"
          ? t("email.notConfigured")
          : t("email.loadFailed"),
      );
      setRows([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [direction, mailReady, page, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const markAllRead = useCallback(async () => {
    if (markingAllRef.current) return;
    markingAllRef.current = true;
    onMarkingAllChange?.(true);
    setError("");
    try {
      const marked = await markGen3InboxRead();
      notifyInboundEmailsRead(marked);
      await load();
    } catch {
      setError(t("email.markAllReadFailed"));
    } finally {
      markingAllRef.current = false;
      onMarkingAllChange?.(false);
    }
  }, [load, onMarkingAllChange, t]);

  useEffect(() => {
    if (!markAllHandle) return;
    markAllHandle.current = { run: () => void markAllRead() };
    return () => {
      markAllHandle.current = null;
    };
  }, [markAllHandle, markAllRead]);

  const markRead = async (row: EmailMessageRow) => {
    try {
      const marked = await markGen3InboxRead(row.id);
      setRows((prev) =>
        prev.map((item) =>
          item.id === row.id
            ? { ...item, unread: false, status: "READ" }
            : item,
        ),
      );
      notifyInboundEmailsRead(marked);
    } catch (err) {
      console.error(err);
    }
  };

  const openRow = async (row: EmailMessageRow) => {
    const request = ++openRequest.current;
    setSelected({ ...row, bodyHtml: null, bodyText: null });
    setBodyLoading(true);
    setBodyError("");
    if (direction === "INBOUND" && row.unread) {
      void markRead(row);
    }
    try {
      const data = await getGen3AdminMailMessage(direction, row.id);
      if (!data) throw new Error(t("email.loadMessageFailed"));
      if (request !== openRequest.current) return;
      setSelected((prev) =>
        prev && prev.id === row.id
          ? {
              ...prev,
              ...(direction === "OUTBOUND" && data ? data : {}),
              bodyHtml: data?.bodyHtml ?? null,
              bodyText: data?.bodyText ?? null,
              errorMessage: data?.errorMessage ?? prev.errorMessage,
            }
          : prev,
      );
    } catch {
      if (request !== openRequest.current) return;
      setBodyError(t("email.loadMessageFailed"));
    } finally {
      if (request === openRequest.current) setBodyLoading(false);
    }
  };

  return (
    <Box>
      {error && !(mailReady === false && error === t("email.notConfigured")) ? (
        error === t("email.notConfigured") ? (
          <Alert severity="warning" sx={{ mb: 2 }}>
            {error}
          </Alert>
        ) : (
          <AdminErrorDialog message={error} onClose={() => setError("")} />
        )
      ) : null}
      <Paper>
        {loading ? (
          <AdminLoading variant="section" />
        ) : rows.length === 0 ? (
          <Typography sx={{ p: 2, textAlign: "center" }} color="text.secondary">
            {t("email.empty")}
          </Typography>
        ) : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{t("email.when")}</TableCell>
                <TableCell>
                  {direction === "INBOUND" ? t("email.from") : t("email.to")}
                </TableCell>
                <TableCell>{t("email.subject")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {rows.map((row) => (
                <TableRow
                  key={row.id}
                  hover
                  sx={{
                    cursor: "pointer",
                    fontWeight: row.unread ? 700 : 400,
                  }}
                  onClick={() => void openRow(row)}
                >
                  <TableCell>{formatWhen(row)}</TableCell>
                  <TableCell>
                    {direction === "INBOUND" ? row.fromAddress : row.toAddress}
                  </TableCell>
                  <TableCell>
                    {row.unread && (
                      <Chip
                        size="small"
                        color="primary"
                        label={t("email.unread")}
                        sx={{ mr: 1 }}
                      />
                    )}
                    {row.subject}
                  </TableCell>
                  <TableCell>{row.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {!loading && (
          <Box sx={{ px: 2, pb: 2 }}>
            <AdminListPagination
              page={page}
              pageSize={ADMIN_MAIL_PAGE_SIZE}
              total={total}
              onPageChange={setPage}
            />
          </Box>
        )}
      </Paper>

      <EmailMessagePreviewDialog
        message={selected}
        bodyLoading={bodyLoading}
        bodyError={bodyError}
        onClose={() => {
          openRequest.current += 1;
          setSelected(null);
          setBodyError("");
          setBodyLoading(false);
        }}
      />
    </Box>
  );
}
