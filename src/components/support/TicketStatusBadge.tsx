import type { TicketStatus } from "@/config/supportTicket";

const STATUS_CLASS: Record<TicketStatus, string> = {
  OPEN: "zivo-casefile-phase-chipmark--unfold",
  WAITING_USER: "zivo-casefile-phase-chipmark--awaiting-member",
  WAITING_ADMIN: "zivo-casefile-phase-chipmark--awaiting-staff",
  RESOLVED: "zivo-casefile-phase-chipmark--cleared",
  CLOSED: "zivo-casefile-phase-chipmark--shut",
};

type TicketStatusBadgeProps = {
  label: string;
  status: string;
};

export default function TicketStatusBadge({
  label,
  status,
}: TicketStatusBadgeProps) {
  const className =
    STATUS_CLASS[status as TicketStatus] ??
    "zivo-casefile-phase-chipmark--shut";

  return (
    <span className={`zivo-casefile-phase-chipmark ${className}`}>{label}</span>
  );
}
