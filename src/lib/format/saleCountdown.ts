export type SaleCountdownParts = {
  expired: boolean;
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

export function getSaleCountdownParts(
  targetIso: string,
  now: Date = new Date(),
): SaleCountdownParts {
  const target = new Date(targetIso);
  const targetMs = target.getTime();
  if (Number.isNaN(targetMs)) {
    return {
      expired: true,
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }

  const totalMs = targetMs - now.getTime();
  if (totalMs <= 0) {
    return {
      expired: true,
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
    };
  }

  const totalSeconds = Math.floor(totalMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { expired: false, totalMs, days, hours, minutes, seconds };
}

export function padCountdownUnit(value: number): string {
  return String(value).padStart(2, "0");
}
