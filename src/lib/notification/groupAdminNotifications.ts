import type { AdminSentNotification as Notification } from "./gen3AdminNotifications";

export type AdminNotificationSingleRow = {
  kind: "single";
  id: string;
  notification: Notification;
  createdAt: string;
};

export type AdminNotificationBroadcastRow = {
  kind: "broadcast";
  id: string;
  broadcastId: string;
  notifications: Notification[];
  createdAt: string;
  recipientCount: number;
  readCount: number;
  unreadCount: number;
};

export type AdminNotificationRow =
  | AdminNotificationSingleRow
  | AdminNotificationBroadcastRow;

function rowCreatedAt(row: AdminNotificationRow): number {
  return new Date(row.createdAt).getTime();
}

export function groupNotificationsForAdmin(
  items: Notification[],
): AdminNotificationRow[] {
  const singles: Notification[] = [];
  const broadcastMap = new Map<string, Notification[]>();

  for (const item of items) {
    if (item.broadcastId) {
      const group = broadcastMap.get(item.broadcastId) ?? [];
      group.push(item);
      broadcastMap.set(item.broadcastId, group);
    } else {
      singles.push(item);
    }
  }

  const rows: AdminNotificationRow[] = [];

  for (const notification of singles) {
    rows.push({
      kind: "single",
      id: notification.id,
      notification,
      createdAt: notification.createdAt,
    });
  }

  for (const [broadcastId, notifications] of broadcastMap.entries()) {
    const sorted = [...notifications].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    const sample = sorted[0];
    if (!sample) continue;

    rows.push({
      kind: "broadcast",
      id: broadcastId,
      broadcastId,
      notifications: sorted,
      createdAt: sample.createdAt,
      recipientCount: sorted.length,
      readCount: sorted.filter((item) => item.isRead).length,
      unreadCount: sorted.filter((item) => !item.isRead).length,
    });
  }

  return rows.sort((a, b) => rowCreatedAt(b) - rowCreatedAt(a));
}

export function filterAdminNotificationRows(
  rows: AdminNotificationRow[],
  filters: {
    typeFilter: string;
    readFilter: string;
    modeFilter: string;
  },
): AdminNotificationRow[] {
  const { typeFilter, readFilter, modeFilter } = filters;

  return rows.filter((row) => {
    if (modeFilter === "SINGLE" && row.kind !== "single") return false;
    if (modeFilter === "BROADCAST" && row.kind !== "broadcast") return false;

    const type =
      row.kind === "single"
        ? row.notification.type
        : row.notifications[0]?.type;
    if (typeFilter !== "ALL" && type !== typeFilter) return false;

    if (readFilter === "ALL") return true;

    if (row.kind === "single") {
      const isRead = !!row.notification.isRead;
      return readFilter === "READ" ? isRead : !isRead;
    }

    if (readFilter === "READ") return row.unreadCount === 0;
    return row.unreadCount > 0;
  });
}

export function getAdminNotificationReadLabel(
  row: AdminNotificationRow,
): string {
  if (row.kind === "single") {
    return row.notification.isRead ? "Read" : "Unread";
  }
  if (row.unreadCount === 0) return "All read";
  if (row.readCount === 0) return "All unread";
  return `Partly read (${row.readCount}/${row.recipientCount})`;
}

export function isAdminNotificationUnread(row: AdminNotificationRow): boolean {
  if (row.kind === "single") return !row.notification.isRead;
  return row.unreadCount > 0;
}
