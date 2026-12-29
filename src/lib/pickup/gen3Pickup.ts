import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import type { PickupPointSnapshot } from "@/config/pickup";

export type Gen3PickupPoint = PickupPointSnapshot & {
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
};
type PickupInput = Omit<Gen3PickupPoint, "id" | "createdAt">;
const FIELDS =
  "id,name,code,phone,country,province,city,district,addressLine1:address_line1,addressLine2:address_line2,postalCode:postal_code,businessHours:business_hours,instructions,isActive:is_active,sortOrder:sort_order,createdAt:created_at";
const PAGE_SIZE = 100;

function table() {
  return getGen3BrowserClient().from("pickup_points");
}

export async function listGen3PickupPoints(activeOnly = false) {
  const points: Gen3PickupPoint[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const query = table()
      .select(FIELDS)
      .order("sort_order")
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1);
    if (activeOnly) query.eq("is_active", true);
    const { data, error } = await query.overrideTypes<
      Gen3PickupPoint[],
      { merge: false }
    >();
    if (error) throw error;
    points.push(...data);
    if (data.length < PAGE_SIZE) return points;
  }
}

export async function getGen3PickupPoint(id: string) {
  const { data, error } = await table()
    .select(FIELDS)
    .eq("id", id)
    .maybeSingle()
    .overrideTypes<Gen3PickupPoint | null, { merge: false }>();
  if (error) throw error;
  return data;
}

export async function saveGen3PickupPoint(point: PickupInput, id?: string) {
  const row = {
    name: point.name,
    code: point.code ?? null,
    phone: point.phone ?? null,
    country: point.country,
    province: point.province ?? null,
    city: point.city ?? null,
    district: point.district ?? null,
    address_line1: point.addressLine1,
    address_line2: point.addressLine2 ?? null,
    postal_code: point.postalCode ?? null,
    business_hours: point.businessHours ?? null,
    instructions: point.instructions ?? null,
    is_active: point.isActive,
    sort_order: point.sortOrder,
  };
  const query = id ? table().update(row).eq("id", id) : table().insert(row);
  const { error } = await query.select("id").single();
  if (error) throw error;
}

export async function deleteGen3PickupPoint(id: string) {
  const { error } = await table().delete().eq("id", id).select("id").single();
  if (error) throw error;
}
