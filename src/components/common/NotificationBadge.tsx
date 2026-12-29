type NotificationBadgeProps = {
  count: number;
  className?: string;
};

export default function NotificationBadge({
  count,
  className = "",
}: NotificationBadgeProps) {
  if (count <= 0) return null;

  const label = count > 99 ? "99+" : String(count);

  return (
    <span
      className={`zivo-ping-chipmark ${className}`.trim()}
      aria-label={`${count} unread`}
    >
      {label}
    </span>
  );
}
