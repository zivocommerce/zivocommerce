"use client";

import { StoreTime } from "@/components/StoreTime";
import { DEFAULT_URL_LOCALE, localizedPath } from "@/i18n/localizedPath";

import { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Typography,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import { MarkEmailRead, MailOutlined } from "@mui/icons-material";
import ExpandMore from "@mui/icons-material/ExpandMore";
import ExpandLess from "@mui/icons-material/ExpandLess";
import {
  listGen3CustomerNotifications,
  markGen3NotificationsRead,
  type CustomerNotification,
} from "@/lib/notification/gen3CustomerNotifications";
import ListPanelSkeleton from "@/components/user/skeleton/ListPanelSkeleton";
import NotificationTypeBadge from "@/components/profile/NotificationTypeBadge";
import { isNotificationType } from "@/config/notification";

const PREVIEW_LIMIT = 10;

type Notification = CustomerNotification & {
  type: string;
  title: string;
  body: string;
  linkUrl: string | null;
};

interface NotificationManagementProps {
  embedded?: boolean;
  userId: string;
}

export default function NotificationManagement({
  embedded = false,
  userId,
}: NotificationManagementProps) {
  const t = useTranslations("frontend");
  const params = useParams();
  const locale = (params?.locale as string) ?? DEFAULT_URL_LOCALE;
  const [rows, setRows] = useState<CustomerNotification[]>([]);
  const [notificationFilter, setNotificationFilter] = useState<
    "all" | "unread"
  >("all");
  const [showAllNotifications, setShowAllNotifications] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const getTypeLabel = (type: string) =>
    isNotificationType(type) ? t(`pings.kinds.${type}`) : type;

  const notifications: Notification[] = rows.map((row) => ({
    ...row,
    type: row.type ?? "SYSTEM",
    title: row.title ?? "",
    body: row.body ?? "",
  }));
  const selected = notifications.find(({ id }) => id === selectedId);

  useEffect(() => {
    let active = true;
    void listGen3CustomerNotifications(userId)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((error) => {
        if (active) {
          console.error("Failed to load notifications:", error);
          setFailed(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  const handleOpen = async (notification: Notification) => {
    setSelectedId(notification.id);
    if (notification.readAt) return;
    try {
      const readAt = await markGen3NotificationsRead({
        target_id: notification.id,
      });
      setRows((prev) =>
        prev.map((item) =>
          item.id === notification.id ? { ...item, readAt } : item,
        ),
      );
    } catch (error) {
      console.error("Failed to mark notification as read:", error);
      setFailed(true);
    }
  };

  const handleMarkAllRead = async () => {
    const through = rows[0]?.createdAt;
    if (!through || markingAll || !rows.some((row) => !row.readAt)) return;
    setMarkingAll(true);
    try {
      const readAt = await markGen3NotificationsRead({ through });
      setRows((prev) =>
        prev.map((item) => ({ ...item, readAt: item.readAt ?? readAt })),
      );
    } catch (error) {
      console.error("Failed to mark notifications as read:", error);
      setFailed(true);
    } finally {
      setMarkingAll(false);
    }
  };

  const handleFollowLink = () => {
    if (!selected?.linkUrl) return;
    const url = selected.linkUrl.startsWith("/")
      ? localizedPath(locale, selected.linkUrl)
      : selected.linkUrl;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  if (loading) return <ListPanelSkeleton count={4} />;

  const unreadCount = notifications.filter((item) => !item.readAt).length;
  const filteredNotifications =
    notificationFilter === "unread"
      ? notifications.filter((item) => !item.readAt)
      : notifications;
  const hiddenNotificationCount = Math.max(
    0,
    filteredNotifications.length - PREVIEW_LIMIT,
  );
  const visibleNotifications = showAllNotifications
    ? filteredNotifications
    : filteredNotifications.slice(0, PREVIEW_LIMIT);

  const selectNotificationFilter = (next: "all" | "unread") => {
    setNotificationFilter(next);
    setShowAllNotifications(false);
  };

  const notificationFilterTabs =
    notifications.length > 0 ? (
      <div
        className="zivo-buyer-helpdesk-panetabs"
        role="tablist"
        aria-label={t("pings.heading")}
      >
        <button
          type="button"
          role="tab"
          className={`zivo-buyer-helpdesk-panetab${notificationFilter === "all" ? " zivo-flag-lit" : ""}`}
          aria-selected={notificationFilter === "all"}
          onClick={() => selectNotificationFilter("all")}
        >
          {t("shared.sieveEvery")}
        </button>
        <button
          type="button"
          role="tab"
          className={`zivo-buyer-helpdesk-panetab${notificationFilter === "unread" ? " zivo-flag-lit" : ""}`}
          aria-selected={notificationFilter === "unread"}
          onClick={() => selectNotificationFilter("unread")}
        >
          {t("pings.unseen")}
          {unreadCount > 0 ? (
            <span className="zivo-buyer-helpdesk-panetab-tally">
              {unreadCount}
            </span>
          ) : null}
        </button>
      </div>
    ) : null;

  const content = (
    <>
      {failed && <p role="alert">{t("shared.fault")}</p>}
      {!embedded && (
        <>
          <div className="zivo-persona-bandsec-crest">
            <div className="zivo-persona-bandsec-headingtext-rank">
              <Typography
                variant="h5"
                className="zivo-persona-bandsec-headingtext"
              >
                {t("pings.heading")}
              </Typography>
              {notificationFilterTabs}
            </div>
            {unreadCount > 0 && (
              <Button
                variant="outlined"
                size="small"
                className="zivo-ping-stamp-seen-ctl"
                startIcon={<MarkEmailRead />}
                onClick={handleMarkAllRead}
                disabled={markingAll}
              >
                {t("pings.stampEverySeen")}
              </Button>
            )}
          </div>
          <Typography
            variant="body2"
            className="zivo-buyer-helpdesk-blurb"
            sx={{ mb: 3 }}
          >
            {t("pings.cue")}
          </Typography>
        </>
      )}

      {embedded && (unreadCount > 0 || notificationFilterTabs) && (
        <div className="zivo-ping-utensilrail zivo-ping-utensilrail--inlaid">
          {notificationFilterTabs}
          {unreadCount > 0 && (
            <Button
              variant="outlined"
              size="small"
              className="zivo-ping-stamp-seen-ctl"
              startIcon={<MarkEmailRead />}
              onClick={handleMarkAllRead}
              disabled={markingAll}
            >
              {t("pings.stampEverySeen")}
            </Button>
          )}
        </div>
      )}

      {notifications.length === 0 ? (
        <Typography color="text.secondary">{t("pings.vacant")}</Typography>
      ) : filteredNotifications.length === 0 ? (
        <Typography color="text.secondary">
          {t("pings.vacantUnseen")}
        </Typography>
      ) : (
        <div className="zivo-ping-roster">
          {visibleNotifications.map((notification) => (
            <button
              key={notification.id}
              type="button"
              className={`zivo-ping-entryitem${notification.readAt ? "" : " zivo-flag-unseen"}`}
              onClick={() => handleOpen(notification)}
            >
              <span
                className="zivo-ping-entryitem-glyphicon"
                aria-hidden="true"
              >
                <MailOutlined />
              </span>
              <div className="zivo-ping-entryitem-core">
                <div className="zivo-ping-entryitem-crest">
                  <span className="zivo-ping-entryitem-headingtext">
                    {notification.title}
                  </span>
                  {!notification.readAt && (
                    <span className="zivo-persona-labeltag zivo-persona-labeltag--unseen">
                      {t("pings.unseen")}
                    </span>
                  )}
                </div>
                <p className="zivo-ping-entryitem-glance">
                  {notification.body}
                </p>
                <div className="zivo-ping-entryitem-asideinfo">
                  <NotificationTypeBadge
                    type={notification.type}
                    label={getTypeLabel(notification.type)}
                  />
                  <span className="zivo-ping-entryitem-clock">
                    <StoreTime value={notification.createdAt} />
                  </span>
                </div>
              </div>
            </button>
          ))}
          {hiddenNotificationCount > 0 ? (
            <button
              type="button"
              className="zivo-persona-roster-flip"
              onClick={() => setShowAllNotifications((open) => !open)}
            >
              {showAllNotifications ? (
                <>
                  {t("shared.revealFewer")}
                  <ExpandLess fontSize="inherit" />
                </>
              ) : (
                <>
                  {t("shared.revealExtraTally", {
                    count: hiddenNotificationCount,
                  })}
                  <ExpandMore fontSize="inherit" />
                </>
              )}
            </button>
          ) : null}
        </div>
      )}

      <Dialog
        open={!!selected}
        onClose={() => setSelectedId(null)}
        maxWidth="sm"
        fullWidth
        className="zivo-sheet zivo-sheet--hearth zivo-persona-sheetform-sheet zivo-ping-sheet"
      >
        {selected && (
          <>
            <DialogTitle className="zivo-ping-sheet-headingtext">
              {selected.title}
            </DialogTitle>
            <DialogContent dividers className="zivo-ping-sheet-matter">
              <div className="zivo-ping-sheet-asideinfo">
                <NotificationTypeBadge
                  type={selected.type}
                  label={getTypeLabel(selected.type)}
                />
                <span className="zivo-ping-entryitem-clock">
                  <StoreTime value={selected.createdAt} />
                </span>
              </div>
              <div className="zivo-ping-sheet-core">{selected.body}</div>
            </DialogContent>
            <DialogActions>
              <Button
                onClick={() => setSelectedId(null)}
                className="zivo-persona-sheetform-abort"
              >
                {t("pings.shut")}
              </Button>
              {selected.linkUrl && (
                <Button
                  variant="contained"
                  onClick={handleFollowLink}
                  className="zivo-persona-sheetform-sendoff"
                >
                  {t("pings.lookatSpec")}
                </Button>
              )}
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  );

  if (embedded) return content;

  return <div className="zivo-persona-matter">{content}</div>;
}
