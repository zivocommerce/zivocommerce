import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { lookupGen3NotificationRecipient } from "@/lib/notification/gen3AdminNotifications";

type CouponInput = {
  id?: string;
  code: string;
  name: string;
  type: string;
  value: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number;
  audience: string;
  allowedOwners?: string[];
  startDate: string;
  endDate: string;
  usageLimit?: number;
  perUserLimit: number;
  stackableWithThreshold: boolean;
  isActive: boolean;
};

export type AdminCoupon = Omit<
  CouponInput,
  | "id"
  | "name"
  | "allowedOwners"
  | "minOrderAmount"
  | "maxDiscountAmount"
  | "usageLimit"
> & {
  id: string;
  name: Record<string, string>;
  allowedOwners: string[];
  usageCount: number;
  minOrderAmount: number | null;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
};

const FIELDS =
  "id,code,name,type,value,minOrderAmount:min_order_amount,maxDiscountAmount:max_discount_amount,audience,allowedOwners:allowed_owners,startDate:start_date,endDate:end_date,usageLimit:usage_limit,usageCount:usage_count,perUserLimit:per_user_limit,stackableWithThreshold:stackable_with_threshold,isActive:is_active";

function table() {
  return getGen3BrowserClient().from("catalog_coupons");
}

export async function listAdminCoupons() {
  const rows: AdminCoupon[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await table()
      .select(FIELDS)
      .order("code")
      .range(offset, offset + size - 1)
      .overrideTypes<AdminCoupon[], { merge: false }>();
    if (error) throw error;
    rows.push(...data);
    if (data.length < size) return rows;
  }
}

export async function getAdminCoupon(id: string) {
  const { data, error } = await table()
    .select(FIELDS)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<AdminCoupon | null, { merge: false }>();
  if (error) throw error;
  return data;
}

export async function saveAdminCoupon(input: CouponInput) {
  const row = {
    code: input.code.trim().toUpperCase(),
    name: JSON.parse(input.name),
    type: input.type,
    value: input.value,
    min_order_amount: input.minOrderAmount ?? null,
    max_discount_amount: input.maxDiscountAmount ?? null,
    audience: input.audience,
    allowed_owners:
      input.audience === "ASSIGNED" ? (input.allowedOwners ?? []) : [],
    start_date: input.startDate,
    end_date: input.endDate,
    usage_limit: input.usageLimit ?? null,
    per_user_limit: input.perUserLimit,
    stackable_with_threshold: input.stackableWithThreshold,
    is_active: input.isActive,
  };
  const query = input.id
    ? table().update(row).eq("id", input.id)
    : table().insert(row);
  const { error } = await query.select("id").single();
  if (error) throw new Error(error.message, { cause: error });
}

export async function deleteAdminCoupon(id: string) {
  const { error } = await table().delete().eq("id", id).select("id").single();
  if (error) throw error;
}

export async function lookupCouponOwners(entries: string[]) {
  const owners = new Set<string>();
  const unresolved: string[] = [];
  for (const entry of new Set(entries)) {
    const result = await lookupGen3NotificationRecipient(
      entry.includes("@") ? { email_address: entry } : { user_id: entry },
    );
    if (result) owners.add(result.profileOwner);
    else unresolved.push(entry);
  }
  return { owners: [...owners], unresolved };
}

export async function getCouponOwnerProfiles(owners: string[]) {
  const profiles = [];
  for (const user_id of owners) {
    const profile = await lookupGen3NotificationRecipient({ user_id });
    if (profile) profiles.push(profile);
  }
  return profiles;
}
