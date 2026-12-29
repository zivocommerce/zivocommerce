import { toDatetimeLocal as storeTime } from "@/lib/admin/datetimeLocal";
export function toDatetimeLocal(value?: string | null | Date): string {
  return storeTime(value || new Date());
}

export type DateDurationPreset = {
  id: string;
  label: string;
  months?: number;
  years?: number;
};

export const DATE_DURATION_PRESETS: DateDurationPreset[] = [
  { id: "1m", label: "1 month", months: 1 },
  { id: "3m", label: "3 months", months: 3 },
  { id: "6m", label: "6 months", months: 6 },
  { id: "1y", label: "1 year", years: 1 },
];

export function addDuration(
  start: Date,
  preset: Pick<DateDurationPreset, "months" | "years">,
): Date {
  const end = new Date(start);
  if (preset.months) {
    end.setUTCMonth(end.getUTCMonth() + preset.months);
  }
  if (preset.years) {
    end.setUTCFullYear(end.getUTCFullYear() + preset.years);
  }
  return end;
}

export function applyDurationPreset(
  startValue: string,
  preset: DateDurationPreset,
): { start: string; end: string } {
  // Calendar arithmetic on wall fields keeps the hour stable across DST.
  const start = startValue || toDatetimeLocal();
  const end = addDuration(new Date(start + "Z"), preset);
  return { start, end: end.toISOString().slice(0, 16) };
}
