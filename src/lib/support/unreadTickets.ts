import type { SupportTicket } from "@/lib/support/gen3Support";

const SEEN_KEY_PREFIX = "zivo-case-viewed-";

export function getSupportTicketSeenAt(ticketId: string): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(`${SEEN_KEY_PREFIX}${ticketId}`);
}

export function markSupportTicketSeen(
  ticketId: string,
  lastMessageAt?: string | null,
) {
  if (typeof window === "undefined" || !lastMessageAt) return;
  localStorage.setItem(`${SEEN_KEY_PREFIX}${ticketId}`, lastMessageAt);
}

export function isSupportTicketUnread(ticket: SupportTicket): boolean {
  if (ticket.status === "CLOSED" || ticket.status === "RESOLVED") return false;
  if (ticket.lastMessageBy !== "ADMIN") return false;

  const lastActivity = ticket.lastMessageAt || ticket.updatedAt;
  if (!lastActivity) return false;

  const seenAt = getSupportTicketSeenAt(ticket.id);
  if (!seenAt) return true;

  return new Date(lastActivity).getTime() > new Date(seenAt).getTime();
}

export function isOpenSupportTicket(ticket: SupportTicket): boolean {
  return ticket.status !== "CLOSED" && ticket.status !== "RESOLVED";
}

export function countUnreadSupportTickets(tickets: SupportTicket[]): number {
  return tickets.filter(isSupportTicketUnread).length;
}
