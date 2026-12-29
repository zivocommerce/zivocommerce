export type PromotionScheduleStatus =
  | "disabled"
  | "scheduled"
  | "ongoing"
  | "ended"
  | "invalid";

type ScheduleRecord = {
  startDate?: unknown;
  endDate?: unknown;
  isActive?: boolean | null;
};

function parseScheduleDate(value: unknown): Date | null {
  if (value == null || value === "") return null;
  const date = new Date(value as string | number | Date);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Aligns with admin promotion list status chips (disabled / not started / active / ended). */
export function resolvePromotionScheduleStatus(
  record: ScheduleRecord,
  at: Date = new Date(),
): PromotionScheduleStatus {
  if (!record.isActive) return "disabled";

  const start = parseScheduleDate(record.startDate);
  const end = parseScheduleDate(record.endDate);
  if (!start || !end) return "invalid";

  if (at < start) return "scheduled";
  if (at > end) return "ended";
  return "ongoing";
}

export function isPromotionScheduleOngoing(
  record: ScheduleRecord,
  at: Date = new Date(),
): boolean {
  return resolvePromotionScheduleStatus(record, at) === "ongoing";
}
