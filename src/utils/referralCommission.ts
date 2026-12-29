export function referralCommissionStateFromProduct(product: {
  referralCommissionRate?: number | null;
  referralCommissionExcluded?: boolean | null;
}) {
  const excluded = product.referralCommissionExcluded === true;
  const rate = product.referralCommissionRate;
  const hasCustomRate =
    rate !== undefined && rate !== null && Number.isFinite(rate);

  return {
    excluded,
    useGlobalRate: !excluded && !hasCustomRate,
    ratePercent: hasCustomRate ? String(Math.round(rate * 1000) / 10) : "",
  };
}

export function buildReferralCommissionPayload(
  excluded: boolean,
  useGlobalRate: boolean,
  ratePercent: string,
): {
  referralCommissionExcluded: boolean;
  referralCommissionRate?: number | null;
} {
  if (excluded) {
    return {
      referralCommissionExcluded: true,
      referralCommissionRate: null,
    };
  }

  if (useGlobalRate) {
    return {
      referralCommissionExcluded: false,
      referralCommissionRate: null,
    };
  }

  const parsed = Number(ratePercent);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
    throw new Error("INVALID_COMMISSION_RATE");
  }

  return {
    referralCommissionExcluded: false,
    referralCommissionRate: parsed / 100,
  };
}
