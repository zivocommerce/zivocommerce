import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import type { PickupPointSnapshot } from "@/config/pickup";
import type {
  Gen3FulfillmentStatus,
  Gen3PaymentStatus,
  Gen3Shipment,
} from "@/lib/commerce/gen3OrderStatus";

export type AdminOrderRow = {
  id: string;
  order_number: string;
  owner_id: string | null;
  status: Gen3PaymentStatus;
  currency: string;
  total: number;
  created_at: string;
  archived_at: string | null;
  delivery_method: "DIGITAL" | "SHIPPING" | "PICKUP";
  fulfillment_status: Gen3FulfillmentStatus;
};
export type AdminOrderListRow = AdminOrderRow & {
  payment_review_count: number;
  owner_email: string | null;
  is_guest: boolean;
};

export type AdminOrderDetail = AdminOrderRow & {
  paid_at: string | null;
  shipping_fee: number;
  shipping_address: Record<string, string> | null;
  pickup_point_snapshot: PickupPointSnapshot | null;
  pickup_contact: { firstName: string; lastName: string; phone: string } | null;
  carrier: string | null;
  tracking_number: string | null;
  shipped_at: string | null;
  pickup_ready_at: string | null;
  fulfilled_at: string | null;
  threshold_discount: number;
  coupon_discount: number;
  guest_email: string | null;
  commerce_shipments: Gen3Shipment[];
  commerce_order_price_adjustments: AdminPriceAdjustment[];
  commerce_order_items: Array<{
    variant_id: string;
    product_name: Record<string, string>;
    sku: string;
    quantity: number;
    shipped_quantity: number;
    fulfillment_type: "DIGITAL" | "PHYSICAL";
    unit_price: number;
    subtotal: number;
  }>;
};

export type AdminPriceAdjustment = {
  id: string;
  variant_id: string | null;
  kind: "ITEM" | "SHIPPING";
  original_amount: number;
  next_amount: number;
  reason: string;
  created_at: string;
};

const LIST_FIELDS =
  "id,order_number,owner_id,status,currency,total,created_at,archived_at,delivery_method,fulfillment_status";
const DETAIL_FIELDS =
  LIST_FIELDS +
  ",paid_at,shipping_fee,threshold_discount,coupon_discount,guest_email,shipping_address,pickup_point_snapshot,pickup_contact,carrier,tracking_number,shipped_at,pickup_ready_at,fulfilled_at,commerce_order_items(variant_id,product_name,sku,quantity,unit_price,subtotal,shipped_quantity,fulfillment_type),commerce_shipments(id,last_notified_at,carrier,tracking_number,shipped_at,commerce_shipment_items(variant_id,quantity)),commerce_order_price_adjustments(id,variant_id,kind,original_amount,next_amount,reason,created_at)";
export const ADMIN_ORDER_PAGE_SIZE = 30;

type AdminOrderListSource = AdminOrderRow & { guest_email: string | null };
type AdminOrderListMeta = {
  order_id: string;
  review_count: number;
  email: string | null;
};

export async function listAdminGen3Orders(
  pageIndex: number,
  archived: boolean,
  status?: Gen3PaymentStatus,
  reviewOnly = false,
) {
  const client = getGen3BrowserClient();
  const offset = pageIndex * ADMIN_ORDER_PAGE_SIZE;
  let pendingIds: string[] | null = null;
  if (reviewOnly) {
    const pending = await client.rpc("admin_pending_review_order_ids");
    if (pending.error) {
      throw new Error(pending.error.message, { cause: pending.error });
    }
    pendingIds = Array.isArray(pending.data) ? pending.data : [];
    if (pendingIds.length === 0) return { items: [], total: 0 };
  }

  let query = client
    .from("commerce_orders")
    .select(`${LIST_FIELDS},guest_email`, { count: "exact" });
  query = archived
    ? query.not("archived_at", "is", null)
    : query.is("archived_at", null);
  if (status) query = query.eq("status", status);
  if (pendingIds) query = query.in("id", pendingIds);
  const listed = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + ADMIN_ORDER_PAGE_SIZE - 1)
    .overrideTypes<AdminOrderListSource[], { merge: false }>();
  if (listed.error) {
    throw new Error(listed.error.message, { cause: listed.error });
  }

  const rows = listed.data;
  const metaById = new Map<string, AdminOrderListMeta>();
  if (rows.length > 0) {
    const meta = await client
      .rpc("admin_order_list_metadata", {
        order_ids: rows.map((row) => row.id),
      })
      .overrideTypes<AdminOrderListMeta[], { merge: false }>();
    if (meta.error) throw new Error(meta.error.message, { cause: meta.error });
    if (!Array.isArray(meta.data)) throw new Error("Invalid order metadata");
    for (const item of meta.data) metaById.set(item.order_id, item);
  }

  return {
    items: rows.map((row) => {
      const item = metaById.get(row.id);
      const { guest_email, ...order } = row;
      return {
        ...order,
        payment_review_count: Number(item?.review_count ?? 0),
        owner_email: item?.email ?? null,
        is_guest: guest_email !== null,
      };
    }),
    total: listed.count ?? 0,
  };
}

export async function getAdminGen3Order(id: string) {
  const { data, error } = await getGen3BrowserClient()
    .from("commerce_orders")
    .select(DETAIL_FIELDS)
    .eq("id", id)
    .order("shipped_at", {
      referencedTable: "commerce_shipments",
      ascending: false,
    })
    .order("created_at", {
      referencedTable: "commerce_order_price_adjustments",
      ascending: false,
    })
    .maybeSingle()
    .overrideTypes<AdminOrderDetail | null, { merge: false }>();
  if (error) throw error;
  return data;
}

export async function fulfillAdminGen3Order(
  id: string,
  action: "READY_FOR_PICKUP" | "COMPLETE",
) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "fulfill_commerce_order",
    {
      target_id: id,
      action,
    },
  );
  if (error) throw error;
  return data;
}

export async function setAdminGen3OrderArchived(id: string, archived: boolean) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "set_commerce_order_archived",
    {
      target_id: id,
      archive_order: archived,
    },
  );
  if (error || data !== true)
    throw error ?? new Error("Order is not ready to archive");
}

export async function updateAdminGen3OrderStatus(
  id: string,
  status: Gen3PaymentStatus,
  fulfillment: Gen3FulfillmentStatus,
) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "update_commerce_order_status",
    {
      target_id: id,
      next_status: status,
      next_fulfillment: fulfillment,
    },
  );
  if (error || data !== true) throw error ?? new Error("Status update failed");
}

export async function repriceAdminGen3Order(
  id: string,
  lines: Record<string, { unitPrice: number; reason: string }>,
  shippingFee: number,
  shippingReason: string,
) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "reprice_unpaid_commerce_order",
    {
      target_id: id,
      lines,
      next_shipping_fee: shippingFee,
      shipping_reason: shippingReason,
    },
  );
  if (error) throw error;
  const total = Number(data);
  if (!Number.isFinite(total)) throw new Error("FAILED");
  return total;
}

export async function deleteAdminGen3Order(id: string) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "delete_archived_commerce_order",
    { target_id: id },
  );
  if (error || data !== true) throw error ?? new Error("Delete failed");
}

export async function recordAdminGen3Pickup(
  id: string,
  selected: Record<string, number>,
) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "record_commerce_pickup",
    {
      target_id: id,
      selected,
    },
  );
  if (error) throw error;
  if (typeof data !== "string") throw new Error("Invalid pickup response");
  return data;
}

export async function createAdminGen3Shipment(
  id: string,
  carrier: string,
  tracking: string,
  selected: Record<string, number>,
  notify = false,
) {
  const { data, error } = await getGen3BrowserClient().rpc(
    notify
      ? "create_commerce_shipment_with_notice"
      : "create_commerce_shipment",
    {
      target_id: id,
      carrier_name: carrier,
      tracking,
      selected,
    },
  );
  if (error) throw error;
  if (typeof data !== "string") throw new Error("Invalid shipment response");
  return data;
}

export async function notifyAdminGen3Shipment(
  id: string,
  shipment: Gen3Shipment,
) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "notify_commerce_shipment",
    {
      target_id: id,
      target_shipment: shipment.id,
      expected_notified_at: shipment.last_notified_at ?? null,
    },
  );
  if (error) throw error;
  return data === true;
}

export async function deleteAdminGen3Shipment(id: string, shipmentId: string) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "delete_commerce_shipment",
    {
      target_id: id,
      target_shipment: shipmentId,
    },
  );
  if (error) throw new Error(error.message, { cause: error });
  if (typeof data !== "string") throw new Error("Invalid shipment response");
  return data;
}

export type AdminOrderPayment = {
  provider: string;
  paymentReference: string;
  amount: string;
  currency: string;
  disposition:
    | "APPLIED"
    | "REVIEW_AMOUNT_MISMATCH"
    | "REVIEW_ORDER_CLOSED"
    | "REVIEW_ALREADY_PAID";
  receivedAt: string;
  reviewedAt: string | null;
  reviewedBy: string | null;
  reviewNote: string | null;
};

export async function listAdminGen3OrderPayments(
  orderId: string,
): Promise<AdminOrderPayment[]> {
  const { data, error } = await getGen3BrowserClient().rpc(
    "list_gen3_admin_order_payments",
    { target_order: orderId },
  );
  if (error) throw new Error(error.message, { cause: error });
  if (!Array.isArray(data)) throw new Error("Invalid payment receipt response");
  return data as AdminOrderPayment[];
}

export async function resolveAdminGen3PaymentReview(
  orderId: string,
  payment: AdminOrderPayment,
  note: string,
) {
  const { error } = await getGen3BrowserClient().rpc(
    "resolve_gen3_admin_payment_review",
    {
      target_order: orderId,
      capture_provider: payment.provider,
      capture_reference: payment.paymentReference,
      note: note.trim() || null,
    },
  );
  if (error) throw new Error(error.message, { cause: error });
}
