const COUPON_ERROR_CODES = new Set([
  "INVALID_COUPON",
  "COUPON_INACTIVE",
  "COUPON_EXPIRED",
  "COUPON_EXHAUSTED",
  "COUPON_USER_LIMIT",
  "COUPON_FIRST_ORDER_ONLY",
  "COUPON_NOT_ASSIGNED",
  "COUPON_MIN_ORDER",
  "COUPON_NO_DISCOUNT",
  "VALIDATION_FAILED",
]);

type BillTranslator = (
  key: string,
  values?: Record<string, string | number>,
) => string;

export function resolveCouponErrorMessage(
  message: string | undefined,
  t: BillTranslator,
): string {
  const code = message?.trim();
  if (code && COUPON_ERROR_CODES.has(code)) {
    return t(`settle.voucherFaults.${code}`);
  }
  return code || t("settle.voucherFaults.VALIDATION_FAILED");
}

export function parseCouponErrorCode(
  error: string | undefined,
): string | undefined {
  if (!error) return undefined;
  try {
    const parsed = JSON.parse(error) as { code?: string };
    if (parsed.code) return parsed.code;
  } catch {
    // not JSON
  }
  return error;
}
