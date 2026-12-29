export const AFTER_SALES_CONFIG_KEY = "afterSales.enabled";
export const AFTER_SALES_WINDOW_DAYS_KEY = "afterSales.windowDays";

export const AFTER_SALES_CONFIG_KEYS = {
  enabled: AFTER_SALES_CONFIG_KEY,
  windowDays: AFTER_SALES_WINDOW_DAYS_KEY,
} as const;

export const AFTER_SALES_PUBLIC_CONFIG_KEYS = [
  AFTER_SALES_CONFIG_KEYS.enabled,
  AFTER_SALES_CONFIG_KEYS.windowDays,
] as const;

export const DEFAULT_AFTER_SALES_WINDOW_DAYS = 7;
export const AFTER_SALES_WINDOW_DAYS_MIN = 1;
export const AFTER_SALES_WINDOW_DAYS_MAX = 365;

export type AfterSalesConfig = {
  enabled: boolean;
  windowDays: number;
};

/** Missing / empty config defaults to enabled. */
export function parseAfterSalesEnabledValue(
  value: string | null | undefined,
): boolean {
  if (value == null || value.trim() === "") return true;
  const normalized = value.trim().toLowerCase();
  return normalized !== "false" && normalized !== "0" && normalized !== "off";
}

/** Missing / invalid values default to 7 days. */
export function parseAfterSalesWindowDays(
  value: string | number | null | undefined,
): number {
  if (value == null || String(value).trim() === "") {
    return DEFAULT_AFTER_SALES_WINDOW_DAYS;
  }
  const days = Number(String(value).trim());
  if (!Number.isFinite(days)) return DEFAULT_AFTER_SALES_WINDOW_DAYS;
  const whole = Math.trunc(days);
  if (
    whole < AFTER_SALES_WINDOW_DAYS_MIN ||
    whole > AFTER_SALES_WINDOW_DAYS_MAX
  ) {
    return DEFAULT_AFTER_SALES_WINDOW_DAYS;
  }
  return whole;
}

export function mergeAfterSalesConfig(
  values: Partial<Record<string, string | null | undefined>>,
): AfterSalesConfig {
  return {
    enabled: parseAfterSalesEnabledValue(
      values[AFTER_SALES_CONFIG_KEYS.enabled],
    ),
    windowDays: parseAfterSalesWindowDays(
      values[AFTER_SALES_CONFIG_KEYS.windowDays],
    ),
  };
}

export function getDefaultAfterSalesConfig(): AfterSalesConfig {
  return {
    enabled: true,
    windowDays: DEFAULT_AFTER_SALES_WINDOW_DAYS,
  };
}
