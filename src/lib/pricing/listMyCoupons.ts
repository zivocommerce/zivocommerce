import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

export type ListedCoupon = {
  id: string;
  code: string;
  name: unknown;
  description?: unknown;
  type: string;
  value: number;
  minOrderAmount?: number | null;
  maxDiscountAmount?: number | null;
  audience: string;
  startDate: string;
  endDate: string;
};

export type MyCouponLists = {
  shared: ListedCoupon[];
  personal: ListedCoupon[];
};

function asCouponList(value: unknown): ListedCoupon[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is ListedCoupon =>
      !!item &&
      typeof item === "object" &&
      typeof (item as ListedCoupon).code === "string",
  );
}

export async function listMyCoupons(): Promise<MyCouponLists> {
  const { data, error } = await getGen3BrowserClient().rpc(
    "list_my_catalog_coupons",
  );
  if (error || !data || typeof data !== "object" || Array.isArray(data)) {
    throw new Error(error?.message ?? "LIST_FAILED");
  }
  const parsed = data as { shared?: unknown; personal?: unknown };
  return {
    shared: asCouponList(parsed.shared),
    personal: asCouponList(parsed.personal),
  };
}
