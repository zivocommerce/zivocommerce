"use client";

import { DEFAULT_URL_LOCALE, localizedPath } from "@/i18n/localizedPath";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useGen3Session } from "@/hooks/useGen3AuthStatus";
import { Button } from "@mui/material";
import { completeNavigationProgress } from "@/utils/navigationProgress";
import { setGen3SupportTicketStatus } from "@/lib/support/gen3Support";
import BreadcrumbNav from "@/components/common/BreadcrumbNav";
import TicketChat from "@/components/support/TicketChat";
import TicketMessageComposer from "@/components/support/TicketMessageComposer";
import TicketStatusBadge from "@/components/support/TicketStatusBadge";
import ListPanelSkeleton from "@/components/user/skeleton/ListPanelSkeleton";
import ZivoConfirmOverlay from "@/components/common/ZivoConfirmOverlay";
import { useTicketConversation } from "@/hooks/useTicketConversation";
import { markSupportTicketSeen } from "@/lib/support/unreadTickets";
import { sendTicketMessage } from "@/lib/support/sendMessage";
import type { SupportAttachmentError } from "@/lib/support/attachments";
import PageHero from "@/components/common/PageHero";
import {
  getTicketCategoryLabel,
  getTicketStatusLabel,
} from "@/config/supportTicket";

export default function TicketDetailPage() {
  const t = useTranslations("frontend");
  const { status: authStatus, userId } = useGen3Session();
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const ticketId = params?.id as string;
  const [reply, setReply] = useState("");
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);
  const [closingTicket, setClosingTicket] = useState(false);

  const { ticket, messages, loading, refresh } = useTicketConversation(
    userId ? ticketId : undefined,
    userId ?? undefined,
  );

  const attachmentErrors: Record<SupportAttachmentError, string> = {
    invalidType: t("helpdesk.annexBadKind"),
    tooLarge: t("helpdesk.annexOverlyBig"),
    tooMany: t("helpdesk.annexOverlyLots"),
  };

  useEffect(() => {
    if (authStatus === "unauthenticated") {
      router.replace(localizedPath(locale, "/"));
    }
  }, [authStatus, locale, router]);

  useEffect(() => {
    if (authStatus !== "authenticated" || loading) return;
    completeNavigationProgress();
  }, [authStatus, loading]);

  useEffect(() => {
    return () => {
      completeNavigationProgress();
    };
  }, []);

  useEffect(() => {
    if (!ticket) return;
    markSupportTicketSeen(ticket.id, ticket.lastMessageAt || ticket.updatedAt);
    window.dispatchEvent(new Event("zivo-case-viewed"));
  }, [ticket]);

  const handleReply = async () => {
    if (!ticket || !userId) return;
    if (ticket.status === "CLOSED" || ticket.status === "RESOLVED") {
      alert(t("helpdesk.casefileSealed"));
      return;
    }
    if (!reply.trim() && pendingFiles.length === 0) return;

    setSubmitting(true);
    try {
      await sendTicketMessage({
        ticketId: ticket.id,
        body: reply,
        files: pendingFiles,
        imageOnlyFallback: t("helpdesk.photoSoleNote"),
      });
      setReply("");
      setPendingFiles([]);
      await refresh();
    } catch (error) {
      console.error(error);
      alert(t("helpdesk.answerMissed"));
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseTicket = async () => {
    if (!ticket) return;
    setClosingTicket(true);
    try {
      await setGen3SupportTicketStatus(ticket.id, "CLOSED", false);
      setShowCloseConfirm(false);
      await refresh();
    } catch (error) {
      console.error(error);
    } finally {
      setClosingTicket(false);
    }
  };

  const breadcrumbItems = [
    { label: t("persona.heading"), path: "/profile" },
    { label: t("persona.helpdeskAdminpanel"), path: "/profile/support" },
    { label: ticket?.subject ?? t("helpdesk.casefileSpec") },
  ];

  if (authStatus !== "authenticated") {
    return null;
  }

  if (loading || !ticket) {
    return (
      <div className="zivo-casefile-specsheet-screen">
        <PageHero title={t("helpdesk.casefileSpec")} />
        <div className="zivo-casefile-specsheet-holder">
          <BreadcrumbNav locale={locale} items={breadcrumbItems} />
          {loading ? (
            <ListPanelSkeleton count={3} />
          ) : (
            <p role="alert">{t("shared.fault")}</p>
          )}
        </div>
      </div>
    );
  }

  const canReply = ticket.status !== "CLOSED" && ticket.status !== "RESOLVED";

  return (
    <div className="zivo-casefile-specsheet-screen">
      <PageHero title={t("helpdesk.casefileSpec")} />
      <div className="zivo-casefile-specsheet-holder">
        <BreadcrumbNav locale={locale} items={breadcrumbItems} />

        <div className="zivo-casefile-specsheet-tile">
          <div className="zivo-casefile-specsheet-crest">
            <div>
              <h2 className="zivo-casefile-specsheet-headingtext">
                {ticket.subject}
              </h2>
              <div className="zivo-casefile-specsheet-asideinfo">
                {ticket.ticketNumber} ·{" "}
                {getTicketCategoryLabel(ticket.category, locale)}
                {ticket.orderNumber ? ` · ${ticket.orderNumber}` : ""}
              </div>
            </div>
            <TicketStatusBadge
              status={ticket.status}
              label={getTicketStatusLabel(ticket.status, locale)}
            />
          </div>

          <div className="zivo-casefile-thread">
            <TicketChat
              messages={messages}
              viewerRole="USER"
              notice={t("helpdesk.safetyBulletin")}
            />

            {canReply && (
              <div className="zivo-casefile-answer-crate">
                <TicketMessageComposer
                  value={reply}
                  onChange={setReply}
                  pendingFiles={pendingFiles}
                  onPendingFilesChange={setPendingFiles}
                  onSubmit={handleReply}
                  submitting={submitting}
                  placeholder={t("helpdesk.answerGhosttext")}
                  submitLabel={t("helpdesk.dispatchAnswer")}
                  loadingLabel={t("shared.waiting")}
                  attachLabel={t("helpdesk.clipPhoto")}
                  emojiLabel={t("helpdesk.placeinGlyph")}
                  attachmentErrors={attachmentErrors}
                  extraActions={
                    <Button
                      variant="outlined"
                      onClick={() => setShowCloseConfirm(true)}
                    >
                      {t("helpdesk.shutCasefile")}
                    </Button>
                  }
                />
              </div>
            )}
          </div>
        </div>
      </div>

      <ZivoConfirmOverlay
        open={showCloseConfirm}
        message={t("helpdesk.affirmShut")}
        confirmLabel={t("shared.affirm")}
        cancelLabel={t("shared.dismiss")}
        confirming={closingTicket}
        onConfirm={handleCloseTicket}
        onCancel={() => !closingTicket && setShowCloseConfirm(false)}
      />
    </div>
  );
}
