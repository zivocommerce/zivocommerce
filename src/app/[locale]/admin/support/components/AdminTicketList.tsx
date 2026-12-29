"use client";

import { DEFAULT_URL_LOCALE } from "@/i18n/localizedPath";

import { useParams } from "next/navigation";
import { useState, useEffect } from "react";
import {
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Box,
  Chip,
  TextField,
  MenuItem,
} from "@mui/material";
import { Visibility } from "@mui/icons-material";
import AdminLoading from "@/components/admin/AdminLoading";
import AdminNavIconButton from "@/components/admin/AdminNavIconButton";
import { useLocale, useTranslations } from "next-intl";
import {
  listGen3SupportTickets,
  type SupportTicket,
} from "@/lib/support/gen3Support";
import {
  getTicketStatusColor,
  getTicketStatusLabel,
  getTicketCategoryLabel,
  getTicketStatusOptions,
} from "@/config/supportTicket";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";

function getSourceLabel(
  source: string | null | undefined,
  t: ReturnType<typeof useTranslations<"admin">>,
) {
  if (source === "GUEST") return t("support.sourceGuest");
  if (source === "ADMIN") return t("support.sourceAdmin");
  return t("support.sourceUser");
}

export default function AdminTicketList() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;

  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [sourceFilter, setSourceFilter] = useState("ALL");

  const loadTickets = async () => {
    setLoading(true);
    try {
      setTickets(await listGen3SupportTickets());
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const filtered = tickets.filter((ticket) => {
    if (statusFilter !== "ALL" && ticket.status !== statusFilter) return false;
    if (sourceFilter !== "ALL" && ticket.source !== sourceFilter) return false;
    return true;
  });

  return (
    <>
      <Box sx={{ display: "flex", gap: 2, mb: 3, flexWrap: "wrap" }}>
        <TextField
          select
          size="small"
          label={t("common.status")}
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          sx={{ minWidth: 160 }}
        >
          <MenuItem value="ALL">{t("common.all")}</MenuItem>
          {getTicketStatusOptions(locale).map((opt) => (
            <MenuItem key={opt.value} value={opt.value}>
              {opt.label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label={t("support.source")}
          value={sourceFilter}
          onChange={(e) => setSourceFilter(e.target.value)}
          sx={{ minWidth: 140 }}
        >
          <MenuItem value="ALL">{t("common.all")}</MenuItem>
          <MenuItem value="USER">{t("support.sourceLoggedIn")}</MenuItem>
          <MenuItem value="GUEST">{t("support.sourceGuest")}</MenuItem>
          <MenuItem value="ADMIN">{t("support.sourceAdmin")}</MenuItem>
        </TextField>
      </Box>

      {loading ? (
        <Paper>
          <AdminLoading variant="section" />
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>{t("support.ticketNumber")}</TableCell>
                <TableCell>{t("support.subject")}</TableCell>
                <TableCell>{t("support.category")}</TableCell>
                <TableCell>{t("support.source")}</TableCell>
                <TableCell>{t("common.user")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell>{t("support.lastUpdated")}</TableCell>
                <TableCell align="right">{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((ticket) => (
                <TableRow key={ticket.id} hover>
                  <TableCell>{ticket.ticketNumber}</TableCell>
                  <TableCell>{ticket.subject}</TableCell>
                  <TableCell>
                    {getTicketCategoryLabel(ticket.category, locale)}
                  </TableCell>
                  <TableCell>{getSourceLabel(ticket.source, t)}</TableCell>
                  <TableCell>{ticket.userEmail || ticket.owner}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={getTicketStatusLabel(ticket.status, locale)}
                      color={getTicketStatusColor(ticket.status)}
                    />
                  </TableCell>
                  <TableCell>
                    {formatAdminDate(
                      ticket.lastMessageAt || ticket.createdAt,
                      adminLang,
                    )}
                  </TableCell>
                  <TableCell align="right">
                    <AdminNavIconButton
                      href={`/support/${ticket.id}`}
                      aria-label={t("common.view")}
                      title={t("common.view")}
                    >
                      <Visibility />
                    </AdminNavIconButton>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    {t("support.emptyTickets")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </>
  );
}
