export type NotificationType = "SYSTEM" | "PROMOTION" | "ORDER";

export const NOTIFICATION_TYPES: NotificationType[] = [
  "SYSTEM",
  "PROMOTION",
  "ORDER",
];

const ADMIN_TYPE_LABELS: Record<NotificationType, string> = {
  SYSTEM: "System",
  PROMOTION: "Promotion",
  ORDER: "Order",
};

export function isNotificationType(type: string): type is NotificationType {
  return NOTIFICATION_TYPES.includes(type as NotificationType);
}

/** Admin console labels. Storefront should use i18n `notifications.types.*`. */
export function getNotificationTypeLabel(type: string): string {
  return ADMIN_TYPE_LABELS[type as NotificationType] ?? type;
}

export const NOTIFICATION_TYPE_OPTIONS: {
  value: NotificationType;
  label: string;
}[] = NOTIFICATION_TYPES.map((value) => ({
  value,
  label: ADMIN_TYPE_LABELS[value],
}));

export function getNotificationTypeBadgeClass(type: string): string {
  switch (type as NotificationType) {
    case "PROMOTION":
      return "zivo-persona-labeltag profile-tag--zivo-dealoffer";
    case "ORDER":
      return "zivo-persona-labeltag profile-tag--zivo-purchase";
    default:
      return "zivo-persona-labeltag profile-tag--zivo-platform";
  }
}

export const BROADCAST_GROUP_OPTIONS = [
  { value: "ALL", label: "All enabled users" },
  { value: "Users", label: "Customers (Users)" },
  { value: "Affiliates", label: "Affiliates" },
];
