import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import type { ReturnReason } from "@/config/returnReasons";

export type Gen3ReturnStatus =
  | "PENDING"
  | "AWAITING_RETURN"
  | "RETURN_RECEIVED"
  | "REJECTED"
  | "CANCELLED";
export type Gen3ReturnRow = {
  id: string;
  return_number: string;
  order_id: string;
  order?: { order_number?: string | null } | null;
  status: Gen3ReturnStatus;
  reason: ReturnReason;
  detail: string | null;
  requested_amount: number;
  currency: string;
  created_at: string;
};
export type Gen3ReturnDetail = Gen3ReturnRow & {
  commerce_return_items: Array<{
    variant_id: string;
    quantity: number;
    sku: string;
    product_name: Record<string, string>;
    amount: number;
  }>;
  commerce_return_events: Array<{
    id: string;
    status: Gen3ReturnStatus;
    note: string | null;
    created_at: string;
  }>;
};

const FIELDS =
  "id,return_number,order_id,status,reason,detail,requested_amount,currency,created_at,order:commerce_orders(order_number)";
const DETAIL =
  FIELDS +
  ",commerce_return_items(variant_id,quantity,sku,product_name,amount),commerce_return_events(id,status,note,created_at)";

function client() {
  return getGen3BrowserClient();
}

export async function requestGen3Return(
  orderId: string,
  requestId: string,
  selection: Record<string, number>,
  reason: ReturnReason,
  detail: string,
) {
  const { data, error } = await client().rpc("request_commerce_return", {
    target_order: orderId,
    request: requestId,
    selected: selection,
    reason_code: reason,
    explanation: detail,
  });
  if (error) throw error;
  if (typeof data !== "string") throw new Error("Invalid return response");
  return data;
}

export async function updateGen3Return(
  id: string,
  action: "APPROVE" | "REJECT" | "RECEIVE" | "CANCEL",
  note?: string,
) {
  const { error } = await client().rpc("update_commerce_return", {
    target_return: id,
    action,
    response_note: note ?? null,
  });
  if (error) throw error;
}

export async function getGen3Return(id: string, ownerId?: string) {
  const fields = ownerId
    ? DETAIL.replace(
        "order:commerce_orders(order_number)",
        "order:commerce_orders!inner(owner_id,order_number)",
      )
    : DETAIL;
  const query = client()
    .from("commerce_returns")
    .select(fields)
    .eq("id", id)
    .order("created_at", { referencedTable: "commerce_return_events" });
  if (ownerId) query.eq("order.owner_id", ownerId);
  const { data, error } = await query
    .maybeSingle()
    .overrideTypes<Gen3ReturnDetail | null, { merge: false }>();
  if (error) throw error;
  return data;
}

export async function listGen3OrderReturns(orderId: string, ownerId: string) {
  const results: Gen3ReturnDetail[] = [];
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await client()
      .from("commerce_returns")
      .select(
        DETAIL.replace(
          "order:commerce_orders(order_number)",
          "order:commerce_orders!inner(owner_id,order_number)",
        ),
      )
      .eq("order_id", orderId)
      .eq("order.owner_id", ownerId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + size - 1)
      .overrideTypes<Gen3ReturnDetail[], { merge: false }>();
    if (error) throw error;
    results.push(...data);
    if (data.length < size) return results;
  }
}

export async function listAdminGen3Returns(
  offset: number,
  status?: Gen3ReturnStatus,
) {
  const size = 30;
  const query = client()
    .from("commerce_returns")
    .select(FIELDS, { count: "exact" })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + size - 1);
  if (status) query.eq("status", status);
  const { data, error, count } = await query.overrideTypes<
    Gen3ReturnRow[],
    { merge: false }
  >();
  if (error) throw error;
  return {
    rows: data,
    total: count ?? 0,
    pageSize: size,
  };
}
