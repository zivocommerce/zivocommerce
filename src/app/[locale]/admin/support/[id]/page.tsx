"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";
import { useAdminError } from "@/components/admin/AdminErrorProvider";

import { adminHref } from "@/lib/admin/adminPaths";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button, TextField, MenuItem, Box } from "@mui/material";
import { ArrowBack } from "@mui/icons-material";
import { useTranslations } from "next-intl";
import { setGen3SupportTicketStatus } from "@/lib/support/gen3Support";
import AdminLoading from "@/components/admin/AdminLoading";
import TicketChat from "@/components/support/TicketChat";
import TicketMessageComposer from "@/components/support/TicketMessageComposer";
import TicketStatusBadge from "@/components/support/TicketStatusBadge";
import { useTicketConversation } from "@/hooks/useTicketConversation";
import { sendTicketMessage } from "@/lib/support/sendMessage";
import {
  getTicketCategoryLabel,
  getTicketStatusLabel,
  getTicketStatusOptions,
} from "@/config/supportTicket";
import {
  completeNavigationProgress,
  startNavigationProgress,
} from "@/utils/navigationProgress";

export default function AdminTicketDetail() {
  const reportAdminError = useAdminError();
  const t = useTranslations("admin");
  const { id, locale } = useParams<{ id: string; locale: string }>();
  const router = useRouter();
  const [reply, setReply] = useState("");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [newStatus, setNewStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { ticket, messages, loading, refresh } = useTicketConversation(id);

  useEffect(() => {
    if (ticket?.status) setNewStatus(ticket.status);
  }, [ticket?.status]);

  const statusValue = newStatus || ticket?.status || "";

  const handleReply = async () => {
    if (!id || !ticket || !ticket.owner) return;
    if (!reply.trim() && pendingFiles.length === 0) return;

    setSubmitting(true);
    startNavigationProgress({ hold: true });
    try {
      await sendTicketMessage({
        asAdmin: true,
        ticketId: ticket.id,
        body: reply,
        files: pendingFiles,
        imageOnlyFallback: t("support.imageOnlyFallback"),
      });
      setReply("");
      setPendingFiles([]);
      await refresh();
    } catch (error) {
      console.error(error);
      reportAdminError(t("support.replyFailed"));
    } finally {
      setSubmitting(false);
      completeNavigationProgress();
    }
  };

  const handleUpdateStatus = async () => {
    if (!id || !statusValue) return;
    startNavigationProgress({ hold: true });
    try {
      await setGen3SupportTicketStatus(id, statusValue, true);
      await refresh();
    } catch (error) {
      console.error(error);
    } finally {
      completeNavigationProgress();
    }
  };

  if (loading) return <AdminLoading />;
  if (!ticket) return <AdminErrorDialog message={t("common.loadFailed")} />;

  const userEmail = ticket.userEmail || ticket.owner || "";

  return (
    <Box className="admin-ticket-detail">
      <div className="admin-ticket-controls">
        <Button
          startIcon={<ArrowBack />}
          onClick={() => router.push(adminHref(locale, "/admin/support"))}
          size="small"
        >
          {t("support.backToList")}
        </Button>

        <div className="admin-ticket-toolbar">
          <TextField
            select
            size="small"
            label={t("common.status")}
            value={statusValue}
            onChange={(e) => setNewStatus(e.target.value)}
            sx={{ minWidth: 132 }}
          >
            {getTicketStatusOptions(locale).map((opt) => (
              <MenuItem key={opt.value} value={opt.value}>
                {opt.label}
              </MenuItem>
            ))}
          </TextField>
          <Button size="small" variant="outlined" onClick={handleUpdateStatus}>
            {t("support.updateStatus")}
          </Button>
        </div>
      </div>
      <div className="admin-panel admin-ticket-panel">
        <div className="admin-ticket-header">
          <div>
            <h2 className="admin-ticket-title">{ticket.subject}</h2>
            <p className="admin-ticket-meta">
              {ticket.ticketNumber} ·{" "}
              {getTicketCategoryLabel(ticket.category, locale)}
              {ticket.orderNumber
                ? ` · ${t("support.orderPrefix", { orderNumber: ticket.orderNumber })}`
                : ""}
            </p>
            <p className="admin-ticket-meta">
              {t("support.userLabel", { email: userEmail })}
            </p>
          </div>
          <TicketStatusBadge
            status={ticket.status}
            label={getTicketStatusLabel(ticket.status, locale)}
          />
        </div>

        <TicketChat messages={messages} viewerRole="ADMIN" />

        {ticket.status !== "CLOSED" && (
          <div className="ticket-reply-box">
            <TicketMessageComposer
              value={reply}
              onChange={setReply}
              pendingFiles={pendingFiles}
              onPendingFilesChange={setPendingFiles}
              onSubmit={handleReply}
              submitting={submitting}
              placeholder={t("support.replyPlaceholder")}
              submitLabel={t("support.sendReply")}
              loadingLabel={t("support.sending")}
              attachLabel={t("support.attachLabel")}
              emojiLabel={t("support.emojiLabel")}
              attachmentErrors={{
                invalidType: t("support.attachmentInvalidType"),
                tooLarge: t("support.attachmentTooLarge"),
                tooMany: t("support.attachmentTooMany"),
              }}
              minRows={2}
              maxRows={4}
            />
          </div>
        )}
      </div>
    </Box>
  );
}
