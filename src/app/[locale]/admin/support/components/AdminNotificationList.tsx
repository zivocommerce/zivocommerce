"use client";
import AdminErrorDialog from "@/components/admin/AdminErrorDialog";

import { useState, useEffect, useMemo, useCallback } from "react";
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
  IconButton,
  TextField,
  MenuItem,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Typography,
} from "@mui/material";
import { Visibility } from "@mui/icons-material";
import { useLocale, useTranslations } from "next-intl";
import AdminLoading from "@/components/admin/AdminLoading";
import {
  listGen3AdminNotifications,
  type AdminSentNotification as Notification,
} from "@/lib/notification/gen3AdminNotifications";
import { NOTIFICATION_TYPE_OPTIONS } from "@/config/notification";
import {
  filterAdminNotificationRows,
  groupNotificationsForAdmin,
  isAdminNotificationUnread,
  type AdminNotificationRow,
} from "@/lib/notification/groupAdminNotifications";
import { formatAdminDate } from "@/lib/admin/formatAdminDate";
import {
  type AdminUiLang,
  DEFAULT_ADMIN_UI_LANG,
  isAdminUiLang,
} from "@/lib/admin/adminUiLocale";

export default function AdminNotificationList() {
  const t = useTranslations("admin");
  const nestedLocale = useLocale();
  const adminLang: AdminUiLang = isAdminUiLang(nestedLocale)
    ? nestedLocale
    : DEFAULT_ADMIN_UI_LANG;

  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [readFilter, setReadFilter] = useState("ALL");
  const [modeFilter, setModeFilter] = useState("ALL");
  const [selected, setSelected] = useState<AdminNotificationRow | null>(null);

  const getNotificationTypeLabel = useCallback(
    (type: string) => {
      const key = `support.notificationTypes.${type}` as const;
      return t.has(key) ? t(key) : type;
    },
    [t],
  );

  const getReadLabel = useCallback(
    (row: AdminNotificationRow) => {
      if (row.kind === "single") {
        return row.notification.isRead
          ? t("support.read")
          : t("support.unread");
      }
      if (row.unreadCount === 0) return t("support.allRead");
      if (row.readCount === 0) return t("support.allUnread");
      return t("support.partialRead", {
        read: row.readCount,
        total: row.recipientCount,
      });
    },
    [t],
  );

  const loadData = async () => {
    setLoading(true);
    try {
      setNotifications(await listGen3AdminNotifications());
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const groupedRows = useMemo(
    () => groupNotificationsForAdmin(notifications),
    [notifications],
  );

  const filtered = useMemo(
    () =>
      filterAdminNotificationRows(groupedRows, {
        typeFilter,
        readFilter,
        modeFilter,
      }),
    [groupedRows, typeFilter, readFilter, modeFilter],
  );

  const getRowTitle = (row: AdminNotificationRow) =>
    row.kind === "single"
      ? row.notification.title
      : (row.notifications[0]?.title ?? "-");

  const getRowType = (row: AdminNotificationRow) => {
    const type =
      row.kind === "single"
        ? row.notification.type
        : row.notifications[0]?.type;
    return type ? getNotificationTypeLabel(type) : "-";
  };

  const getRowSentBy = (row: AdminNotificationRow) =>
    row.kind === "single"
      ? row.notification.sentBy || "-"
      : row.notifications[0]?.sentBy || "-";

  const getRecipientLabel = (row: AdminNotificationRow) => {
    if (row.kind === "single") {
      return row.notification.ownerEmail;
    }
    return t("support.recipientCount", { count: row.recipientCount });
  };

  return (
    <>
      {failed && <AdminErrorDialog message={t("common.loadFailed")} />}
      <Box sx={{ display: "flex", gap: 2, mb: 3, flexWrap: "wrap" }}>
        <TextField
          select
          size="small"
          label={t("common.type")}
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          sx={{ minWidth: 140 }}
        >
          <MenuItem value="ALL">{t("common.all")}</MenuItem>
          {NOTIFICATION_TYPE_OPTIONS.map((opt) => (
            <MenuItem key={opt.value} value={opt.value}>
              {getNotificationTypeLabel(opt.value)}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          size="small"
          label={t("support.sendMode")}
          value={modeFilter}
          onChange={(e) => setModeFilter(e.target.value)}
          sx={{ minWidth: 140 }}
        >
          <MenuItem value="ALL">{t("common.all")}</MenuItem>
          <MenuItem value="SINGLE">{t("support.modeSingle")}</MenuItem>
          <MenuItem value="BROADCAST">{t("support.modeBroadcast")}</MenuItem>
        </TextField>
        <TextField
          select
          size="small"
          label={t("support.readStatus")}
          value={readFilter}
          onChange={(e) => setReadFilter(e.target.value)}
          sx={{ minWidth: 140 }}
        >
          <MenuItem value="ALL">{t("common.all")}</MenuItem>
          <MenuItem value="READ">{t("support.read")}</MenuItem>
          <MenuItem value="UNREAD">{t("support.unread")}</MenuItem>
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
                <TableCell>{t("common.title")}</TableCell>
                <TableCell>{t("common.type")}</TableCell>
                <TableCell>{t("support.sendMode")}</TableCell>
                <TableCell>{t("support.recipientUser")}</TableCell>
                <TableCell>{t("common.status")}</TableCell>
                <TableCell>{t("support.sentBy")}</TableCell>
                <TableCell>{t("common.createdAt")}</TableCell>
                <TableCell align="right">{t("common.actions")}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {filtered.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>{getRowTitle(row)}</TableCell>
                  <TableCell>{getRowType(row)}</TableCell>
                  <TableCell>
                    {row.kind === "broadcast"
                      ? t("support.modeBroadcast")
                      : t("support.modeSingle")}
                  </TableCell>
                  <TableCell>{getRecipientLabel(row)}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={getReadLabel(row)}
                      color={
                        isAdminNotificationUnread(row) ? "primary" : "default"
                      }
                    />
                  </TableCell>
                  <TableCell>{getRowSentBy(row)}</TableCell>
                  <TableCell>
                    {formatAdminDate(row.createdAt, adminLang)}
                  </TableCell>
                  <TableCell align="right">
                    <IconButton onClick={() => setSelected(row)}>
                      <Visibility />
                    </IconButton>
                  </TableCell>
                </TableRow>
              ))}
              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    {t("support.emptyNotifications")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog
        open={!!selected}
        onClose={() => setSelected(null)}
        maxWidth="sm"
        fullWidth
      >
        {selected && (
          <>
            <DialogTitle>{getRowTitle(selected)}</DialogTitle>
            <DialogContent dividers>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                {getRowType(selected)} ·{" "}
                {selected.kind === "broadcast"
                  ? t("support.modeBroadcast")
                  : t("support.modeSingle")}{" "}
                · {formatAdminDate(selected.createdAt, adminLang)}
              </Typography>

              {selected.kind === "single" ? (
                <>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 2 }}
                  >
                    {t("support.recipientUserLabel", {
                      email: selected.notification.ownerEmail,
                    })}
                  </Typography>
                  {selected.notification.linkUrl && (
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mb: 2 }}
                    >
                      {t("support.linkUrlLabel", {
                        url: selected.notification.linkUrl,
                      })}
                    </Typography>
                  )}
                </>
              ) : (
                <>
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mb: 2 }}
                  >
                    {t("support.sentToRecipients", {
                      count: selected.recipientCount,
                    })}{" "}
                    · {getReadLabel(selected)}
                  </Typography>
                  {selected.notifications[0]?.linkUrl && (
                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{ mb: 2 }}
                    >
                      {t("support.linkUrlLabel", {
                        url: selected.notifications[0].linkUrl,
                      })}
                    </Typography>
                  )}
                  <Box
                    sx={{
                      mb: 2,
                      maxHeight: 160,
                      overflowY: "auto",
                      border: "1px solid",
                      borderColor: "divider",
                      borderRadius: 1,
                      p: 1,
                    }}
                  >
                    {selected.notifications.map((item) => (
                      <Typography
                        key={item.id}
                        variant="body2"
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: 1,
                          py: 0.5,
                          borderBottom: "1px solid",
                          borderColor: "divider",
                          "&:last-child": { borderBottom: 0 },
                        }}
                      >
                        <span>{item.ownerEmail}</span>
                        <span>
                          {item.isRead
                            ? t("support.read")
                            : t("support.unread")}
                        </span>
                      </Typography>
                    ))}
                  </Box>
                </>
              )}

              <Typography sx={{ whiteSpace: "pre-wrap" }}>
                {selected.kind === "single"
                  ? selected.notification.body
                  : selected.notifications[0]?.body}
              </Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setSelected(null)}>
                {t("common.close")}
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );
}
