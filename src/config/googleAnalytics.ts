export const GOOGLE_ANALYTICS_CONFIG_KEYS = {
  measurementId: "analytics.ga.measurementId",
} as const;

export const GOOGLE_ANALYTICS_PUBLIC_CONFIG_KEYS = [
  GOOGLE_ANALYTICS_CONFIG_KEYS.measurementId,
] as const;

export type GoogleAnalyticsConfig = {
  /** GA4 Measurement ID (e.g. G-XXXXXXXXXX). Empty = do not load. */
  measurementId: string;
};

/** GA4 measurement IDs look like G-XXXXXXXXXX */
const GA4_MEASUREMENT_ID_PATTERN = /^G-[A-Z0-9]+$/i;

export function normalizeGaMeasurementId(
  value: string | null | undefined,
): string {
  return value?.trim() ?? "";
}

export function isValidGaMeasurementId(value: string): boolean {
  return GA4_MEASUREMENT_ID_PATTERN.test(value);
}

export function validateGaMeasurementId(
  value: string,
): { ok: true; measurementId: string } | { ok: false; error: string } {
  const measurementId = normalizeGaMeasurementId(value);
  if (!measurementId) {
    return { ok: true, measurementId: "" };
  }
  if (!isValidGaMeasurementId(measurementId)) {
    return {
      ok: false,
      error: "Invalid GA4 Measurement ID (expected format: G-XXXXXXXXXX)",
    };
  }
  return { ok: true, measurementId: measurementId.toUpperCase() };
}

export function mergeGoogleAnalyticsConfig(
  values: Partial<Record<string, string | null | undefined>>,
): GoogleAnalyticsConfig {
  return {
    measurementId: normalizeGaMeasurementId(
      values[GOOGLE_ANALYTICS_CONFIG_KEYS.measurementId],
    ),
  };
}
