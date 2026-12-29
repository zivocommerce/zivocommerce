import {
  getDefaultAdminTimeZone,
  zonedWallTimeToUtc,
} from "@/lib/site/siteTimezone";

export function toDatetimeLocal(iso?: string | null | Date): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (!Number.isFinite(date.getTime())) return "";
  const parts = new Intl.DateTimeFormat("sv-SE", {
    timeZone: getDefaultAdminTimeZone(),
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const fields = Object.fromEntries(
    parts.map(({ type, value }) => [type, value]),
  );
  return `${fields.year}-${fields.month}-${fields.day}T${fields.hour}:${fields.minute}`;
}

// datetime-local contains wall time only. Reject invalid dates and skipped DST hours.
export function storeInputDate(value: string): Date {
  const match = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?$/.exec(
    value.trim(),
  );
  if (!match) return new Date(NaN);
  const [, year, month, day, hour, minute, second] = match;
  const date = zonedWallTimeToUtc(
    +year,
    +month,
    +day,
    +hour,
    +minute,
    Number(second || 0),
    getDefaultAdminTimeZone(),
  );
  return toDatetimeLocal(date) === match[0].slice(0, 16) ? date : new Date(NaN);
}

export function fromDatetimeLocal(value: string): string | null {
  if (!value.trim()) return null;
  return storeInputDate(value).toISOString();
}
