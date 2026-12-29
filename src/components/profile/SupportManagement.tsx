"use client";

import { v4 as uuidv4 } from "uuid";
import { StoreTime } from "@/components/StoreTime";
import { DEFAULT_URL_LOCALE, localizedPath } from "@/i18n/localizedPath";

import { useState, useEffect, useMemo } from "react";
import { useRouter, useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Typography,
  Button,
  TextField,
  MenuItem,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
} from "@mui/material";
import { Add as AddIcon } from "@mui/icons-material";
import ExpandMore from "@mui/icons-material/ExpandMore";
import ExpandLess from "@mui/icons-material/ExpandLess";
import ChatBubbleOutlineOutlinedIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import { startNavigationProgress } from "@/utils/navigationProgress";
import TicketStatusBadge from "@/components/support/TicketStatusBadge";
import TicketMessageComposer from "@/components/support/TicketMessageComposer";
import ListPanelSkeleton from "@/components/user/skeleton/ListPanelSkeleton";
import {
  getTicketCategoryLabel,
  getTicketCategoryOptions,
  getTicketStatusLabel,
} from "@/config/supportTicket";
import {
  isSupportTicketUnread,
  isOpenSupportTicket,
} from "@/lib/support/unreadTickets";
import {
  createGen3SupportTicket,
  listGen3SupportTickets,
  type SupportTicket,
} from "@/lib/support/gen3Support";
import { uploadSupportAttachments } from "@/lib/support/attachments";
import type { SupportAttachmentError } from "@/lib/support/attachments";

const PREVIEW_LIMIT = 10;

interface SupportManagementProps {
  embedded?: boolean;
  userId: string;
}

export default function SupportManagement({
  embedded = false,
  userId,
}: SupportManagementProps) {
  const t = useTranslations("frontend");
  const router = useRouter();
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [ticketFilter, setTicketFilter] = useState<"all" | "open">("all");
  const [showAllTickets, setShowAllTickets] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [form, setForm] = useState({
    category: "OTHER",
    subject: "",
    body: "",
    orderNumber: "",
  });

  const attachmentErrors: Record<SupportAttachmentError, string> = {
    invalidType: t("helpdesk.annexBadKind"),
    tooLarge: t("helpdesk.annexOverlyBig"),
    tooMany: t("helpdesk.annexOverlyLots"),
  };

  const goToTicket = (ticketId: string) => {
    startNavigationProgress({ hold: true });
    router.push(localizedPath(locale, `/support/${ticketId}`));
  };

  useEffect(() => {
    let active = true;
    void listGen3SupportTickets(userId)
      .then((rows) => {
        if (active) setTickets(rows);
      })
      .catch((error) => {
        if (active) console.error(error);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const handleCreate = async () => {
    if (submitting || !form.subject.trim()) return;
    if (!form.body.trim() && pendingFiles.length === 0) return;
    setSubmitting(true);
    try {
      const ticketId = uuidv4();
      const attachmentKeys = await uploadSupportAttachments(
        pendingFiles,
        ticketId,
      );
      await createGen3SupportTicket({
        ticketId,
        category: form.category,
        subject: form.subject.trim(),
        orderNumber: form.orderNumber.trim() || undefined,
        body: form.body.trim() || t("helpdesk.photoSoleNote"),
        attachmentKeys,
      });

      setDialogOpen(false);
      setForm({ category: "OTHER", subject: "", body: "", orderNumber: "" });
      setPendingFiles([]);
      goToTicket(ticketId);
    } catch (error) {
      console.error(error);
      alert(t("helpdesk.makeMissed"));
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTickets = useMemo(() => {
    if (ticketFilter === "open") {
      return tickets.filter(isOpenSupportTicket);
    }
    return tickets;
  }, [tickets, ticketFilter]);
  const openTicketCount = useMemo(
    () => tickets.filter(isOpenSupportTicket).length,
    [tickets],
  );
  const hiddenTicketCount = Math.max(0, filteredTickets.length - PREVIEW_LIMIT);
  const visibleTickets = useMemo(
    () =>
      showAllTickets
        ? filteredTickets
        : filteredTickets.slice(0, PREVIEW_LIMIT),
    [filteredTickets, showAllTickets],
  );

  const selectTicketFilter = (next: "all" | "open") => {
    setTicketFilter(next);
    setShowAllTickets(false);
  };

  const ticketFilterTabs =
    tickets.length > 0 ? (
      <div
        className="zivo-buyer-helpdesk-panetabs"
        role="tablist"
        aria-label={t("persona.helpdeskAdminpanel")}
      >
        <button
          type="button"
          role="tab"
          className={`zivo-buyer-helpdesk-panetab${ticketFilter === "all" ? " zivo-flag-lit" : ""}`}
          aria-selected={ticketFilter === "all"}
          onClick={() => selectTicketFilter("all")}
        >
          {t("shared.sieveEvery")}
        </button>
        <button
          type="button"
          role="tab"
          className={`zivo-buyer-helpdesk-panetab${ticketFilter === "open" ? " zivo-flag-lit" : ""}`}
          aria-selected={ticketFilter === "open"}
          onClick={() => selectTicketFilter("open")}
        >
          {t("helpdesk.sieveUnfold")}
          {openTicketCount > 0 ? (
            <span className="zivo-buyer-helpdesk-panetab-tally">
              {openTicketCount}
            </span>
          ) : null}
        </button>
      </div>
    ) : null;

  const resetDialog = () => {
    setDialogOpen(false);
    setPendingFiles([]);
  };

  const header = !embedded && (
    <>
      <div className="zivo-persona-bandsec-crest">
        <div className="zivo-persona-bandsec-headingtext-rank">
          <Typography variant="h5" className="zivo-persona-bandsec-headingtext">
            {t("persona.helpdeskAdminpanel")}
          </Typography>
          {ticketFilterTabs}
        </div>
        <Button
          variant="contained"
          className="zivo-locus-insert-ctl"
          startIcon={<AddIcon />}
          onClick={() => setDialogOpen(true)}
        >
          {t("helpdesk.freshCasefile")}
        </Button>
      </div>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {t("persona.helpdeskAdminpanelCue")}
      </Typography>
    </>
  );

  const ticketActions = embedded && (
    <Box
      sx={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 2,
        mb: 2,
      }}
    >
      {ticketFilterTabs}
      <Button
        variant="contained"
        className="zivo-locus-insert-ctl"
        startIcon={<AddIcon />}
        onClick={() => setDialogOpen(true)}
      >
        {t("helpdesk.freshCasefile")}
      </Button>
    </Box>
  );

  const body = (
    <>
      {ticketActions}
      {loading ? (
        <ListPanelSkeleton count={3} />
      ) : tickets.length === 0 ? (
        <Typography color="text.secondary">
          {t("helpdesk.noneCasefiles")}
        </Typography>
      ) : filteredTickets.length === 0 ? (
        <Typography color="text.secondary">
          {t("helpdesk.noneUnfoldCasefiles")}
        </Typography>
      ) : (
        <div className="zivo-helpdesk-casefile-roster">
          {visibleTickets.map((ticket) => {
            const unread = isSupportTicketUnread(ticket);
            return (
              <div
                key={ticket.id}
                className={`zivo-helpdesk-casefile-tile${unread ? " zivo-flag-unseen" : ""}`}
                onClick={() => goToTicket(ticket.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    goToTicket(ticket.id);
                  }
                }}
                role="button"
                tabIndex={0}
              >
                <span
                  className="zivo-helpdesk-casefile-tile-glyphicon"
                  aria-hidden="true"
                >
                  <ChatBubbleOutlineOutlinedIcon />
                </span>
                <div className="zivo-helpdesk-casefile-tile-core">
                  <div className="zivo-helpdesk-casefile-crest">
                    <div className="zivo-helpdesk-casefile-headingtext-enclose">
                      {unread && (
                        <span className="zivo-helpdesk-casefile-unseen-pip" />
                      )}
                      <div className="zivo-helpdesk-casefile-headingtext">
                        {ticket.subject}
                      </div>
                    </div>
                    <TicketStatusBadge
                      status={ticket.status}
                      label={getTicketStatusLabel(ticket.status, locale)}
                    />
                  </div>
                  <div className="zivo-helpdesk-casefile-asideinfo">
                    <span className="zivo-helpdesk-casefile-num">
                      {ticket.ticketNumber}
                    </span>
                    <span>
                      {getTicketCategoryLabel(ticket.category, locale)}
                    </span>
                    {ticket.orderNumber && <span>{ticket.orderNumber}</span>}
                  </div>
                  <div className="zivo-helpdesk-casefile-clock">
                    <StoreTime
                      value={ticket.lastMessageAt || ticket.createdAt}
                    />
                  </div>
                </div>
              </div>
            );
          })}
          {hiddenTicketCount > 0 ? (
            <button
              type="button"
              className="zivo-persona-roster-flip"
              onClick={() => setShowAllTickets((open) => !open)}
            >
              {showAllTickets ? (
                <>
                  {t("shared.revealFewer")}
                  <ExpandLess fontSize="inherit" />
                </>
              ) : (
                <>
                  {t("shared.revealExtraTally", { count: hiddenTicketCount })}
                  <ExpandMore fontSize="inherit" />
                </>
              )}
            </button>
          ) : null}
        </div>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => !submitting && resetDialog()}
        maxWidth="sm"
        fullWidth
        className="zivo-sheet zivo-sheet--hearth zivo-persona-sheetform-sheet"
      >
        <DialogTitle>{t("helpdesk.freshCasefile")}</DialogTitle>
        <DialogContent className="zivo-persona-sheetform-sheet-matter">
          <div className="zivo-persona-sheetform-slot">
            <label
              className="zivo-persona-sheetform-caption"
              htmlFor="zivo-casefile-group"
            >
              {t("helpdesk.group")}
            </label>
            <TextField
              id="zivo-casefile-group"
              select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              fullWidth
              size="small"
            >
              {getTicketCategoryOptions(locale).map((opt) => (
                <MenuItem key={opt.value} value={opt.value}>
                  {opt.label}
                </MenuItem>
              ))}
            </TextField>
          </div>
          <div className="zivo-persona-sheetform-slot">
            <label
              className="zivo-persona-sheetform-caption zivo-persona-sheetform-caption-needed"
              htmlFor="zivo-casefile-topic"
            >
              {t("helpdesk.topic")}
            </label>
            <TextField
              id="zivo-casefile-topic"
              value={form.subject}
              onChange={(e) => setForm({ ...form, subject: e.target.value })}
              fullWidth
              size="small"
            />
          </div>
          <div className="zivo-persona-sheetform-slot">
            <label
              className="zivo-persona-sheetform-caption"
              htmlFor="zivo-casefile-purchase"
            >
              {t("helpdesk.purchaseSerialExtraok")}
            </label>
            <TextField
              id="zivo-casefile-purchase"
              value={form.orderNumber}
              onChange={(e) =>
                setForm({ ...form, orderNumber: e.target.value })
              }
              fullWidth
              size="small"
            />
          </div>
          <div className="zivo-persona-sheetform-slot">
            <label className="zivo-persona-sheetform-caption zivo-persona-sheetform-caption-needed">
              {t("helpdesk.note")}
            </label>
            <TicketMessageComposer
              value={form.body}
              onChange={(body) => setForm({ ...form, body })}
              pendingFiles={pendingFiles}
              onPendingFilesChange={setPendingFiles}
              onSubmit={handleCreate}
              submitting={submitting}
              placeholder={t("helpdesk.noteGhosttext")}
              attachLabel={t("helpdesk.clipPhoto")}
              emojiLabel={t("helpdesk.placeinGlyph")}
              attachmentErrors={attachmentErrors}
              showSubmit={false}
              minRows={4}
              maxRows={8}
            />
          </div>
        </DialogContent>
        <DialogActions>
          <Button
            onClick={resetDialog}
            disabled={submitting}
            className="zivo-persona-sheetform-abort"
          >
            {t("shared.dismiss")}
          </Button>
          <Button
            variant="contained"
            className="zivo-persona-sheetform-sendoff"
            onClick={handleCreate}
            disabled={
              submitting ||
              !form.subject.trim() ||
              (!form.body.trim() && pendingFiles.length === 0)
            }
          >
            {submitting ? t("shared.waiting") : t("helpdesk.sendoff")}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );

  if (embedded) return body;

  return (
    <div className="zivo-persona-matter">
      {header}
      {body}
    </div>
  );
}
