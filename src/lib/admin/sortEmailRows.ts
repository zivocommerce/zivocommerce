export type EmailListDirection = "INBOUND" | "OUTBOUND";

type TimedEmailRow = {
  id?: string;
  receivedAt?: string | null;
  sentAt?: string | null;
  createdAt?: string | null;
};

/** Time shown in the admin list. Inbox uses the message date, not import time. */
export function emailListTime(
  row: TimedEmailRow,
  direction: EmailListDirection,
): number {
  const raw =
    direction === "INBOUND"
      ? row.receivedAt || row.createdAt || row.sentAt
      : row.sentAt || row.createdAt || row.receivedAt;
  const parsed = raw ? Date.parse(raw) : Number.NaN;
  return Number.isFinite(parsed) ? parsed : 0;
}

export function sortEmailRows<T extends TimedEmailRow>(
  rows: readonly T[],
  direction: EmailListDirection,
): T[] {
  return [...rows].sort((left, right) => {
    const delta =
      emailListTime(right, direction) - emailListTime(left, direction);
    if (delta !== 0) return delta;
    return String(left.id ?? "").localeCompare(String(right.id ?? ""));
  });
}
