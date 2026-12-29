type ScheduleDateRecord = {
  saleStartAt?: unknown;
};

function parseScheduleDate(value: unknown): Date | null {
  if (value == null || value === "") return null;
  const date = new Date(value as string | number | Date);
  return Number.isNaN(date.getTime()) ? null : date;
}

export type ProductSaleStatus = "unpublished" | "scheduled" | "on_sale";

export type ProductSaleRecord = ScheduleDateRecord & {
  isPublished?: boolean | null;
};

/** Published product is purchasable when saleStartAt is unset or already reached. */
export function isProductAvailableForPurchase(
  record: ProductSaleRecord,
  at: Date = new Date(),
): boolean {
  if (record.isPublished === false) return false;

  const start = parseScheduleDate(record.saleStartAt);
  if (!start) return true;
  return at >= start;
}

export function resolveProductSaleStatus(
  record: ProductSaleRecord,
  at: Date = new Date(),
): ProductSaleStatus {
  if (record.isPublished === false) return "unpublished";

  const start = parseScheduleDate(record.saleStartAt);
  if (start && at < start) return "scheduled";
  return "on_sale";
}

export function getProductSaleStartAt(record: ScheduleDateRecord): Date | null {
  return parseScheduleDate(record.saleStartAt);
}
