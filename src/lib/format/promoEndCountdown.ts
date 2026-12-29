export type PromoEndCountdownParts = {
  expired: boolean;
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
};

export type CoarsePromoCountdownUnit = "days" | "hours" | "minutes" | "seconds";

export type CoarsePromoCountdown = {
  expired: boolean;
  unit: CoarsePromoCountdownUnit;
  value: number;
};

export function getPromoEndCountdownParts(
  targetIso: string,
  now: Date = new Date(),
): PromoEndCountdownParts {
  const targetMs = new Date(targetIso).getTime();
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

  return {
    expired: false,
    totalMs,
    days,
    hours,
    minutes,
    seconds,
  };
}

/** Largest meaningful unit only: 6d20h → 6 days, 23h40m → 23 hours, etc. */
export function toCoarsePromoCountdown(
  parts: PromoEndCountdownParts,
): CoarsePromoCountdown {
  if (parts.expired) {
    return { expired: true, unit: "seconds", value: 0 };
  }
  if (parts.days >= 1) {
    return { expired: false, unit: "days", value: parts.days };
  }
  if (parts.hours >= 1) {
    return { expired: false, unit: "hours", value: parts.hours };
  }
  if (parts.minutes >= 1) {
    return { expired: false, unit: "minutes", value: parts.minutes };
  }
  return {
    expired: false,
    unit: "seconds",
    value: Math.max(1, parts.seconds),
  };
}
