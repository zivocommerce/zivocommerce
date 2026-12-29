import type { NotificationType } from "@/config/notification";

const TYPE_CLASS: Record<NotificationType, string> = {
  SYSTEM: "zivo-persona-labeltag--platform",
  PROMOTION: "zivo-persona-labeltag--dealoffer",
  ORDER: "zivo-persona-labeltag--purchase",
};

type NotificationTypeBadgeProps = {
  type: string;
  label: string;
};

export default function NotificationTypeBadge({
  type,
  label,
}: NotificationTypeBadgeProps) {
  const variant =
    TYPE_CLASS[type as NotificationType] ?? "zivo-persona-labeltag--platform";

  return <span className={`zivo-persona-labeltag ${variant}`}>{label}</span>;
}
