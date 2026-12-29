import type { createClient } from "@aws-amplifygen3/backend-client-js";
import type {
  Gen3FulfillmentStatus,
  Gen3PaymentStatus,
} from "./gen3OrderStatus";

type CommerceClient = ReturnType<typeof createClient>;

export function getGen3Cart(client: CommerceClient) {
  return client
    .from("cart_items")
    .select("variant_id,quantity")
    .order("variant_id");
}

export function setGen3CartQuantity(
  client: CommerceClient,
  variantId: string,
  quantity: number,
) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 999) {
    throw new RangeError("Cart quantity must be an integer between 0 and 999");
  }
  const cart = client.from("cart_items");
  return quantity === 0
    ? cart.delete().eq("variant_id", variantId)
    : cart
        .update({ quantity })
        .eq("variant_id", variantId)
        .select("quantity")
        .single();
}

export type CheckoutPaymentChoice = {
  method: string;
  billingAddress?: Record<string, string> | null;
};

function paymentChoiceArgs(payment?: Partial<CheckoutPaymentChoice>) {
  return {
    pay_method: payment?.method ?? null,
    billing_address: payment?.billingAddress ?? null,
  };
}

/** Reuse the same request ID when retrying an uncertain checkout response. */
export function checkoutGen3Cart(
  client: CommerceClient,
  requestId: string,
  selected: Record<string, number>,
  payment?: CheckoutPaymentChoice,
) {
  return client.rpc("checkout_selected_cart", {
    request_id: requestId,
    selected,
    ...paymentChoiceArgs(payment),
  });
}

export function getGen3Order(
  client: CommerceClient,
  orderId: string,
  ownerId: string,
) {
  return client
    .from("commerce_orders")
    .select(
      "id,order_number,status,currency,total,created_at,payment_due_at,paid_at,expired_at,cancelled_at,payment_method,delivery_method,shipping_fee,threshold_discount,coupon_discount,coupon_snapshot,shipping_address,billing_address,shipping_breakdown,pickup_point_snapshot,pickup_contact,fulfillment_status,shipped_at,fulfilled_at,carrier,tracking_number,commerce_order_items(*),commerce_shipments(id,carrier,tracking_number,shipped_at,commerce_shipment_items(variant_id,quantity))",
    )
    .eq("id", orderId)
    .eq("owner_id", ownerId)
    .order("shipped_at", {
      referencedTable: "commerce_shipments",
      ascending: false,
    })
    .maybeSingle();
}

export function rememberPendingPaymentMethod(
  client: CommerceClient,
  orderId: string,
  method: string,
  accessToken?: string | null,
) {
  return client.rpc("set_pending_order_payment_method", {
    target_id: orderId,
    method,
    access_token: accessToken ?? null,
  });
}

export function cancelGen3PendingOrder(
  client: CommerceClient,
  orderId: string,
) {
  return client.rpc("cancel_pending_order", { order_id: orderId });
}

export type Gen3OrderSummary = {
  id: string;
  order_number: string;
  status: Gen3PaymentStatus;
  fulfillment_status: Gen3FulfillmentStatus;
  currency: string;
  total: number;
  created_at: string;
  payment_method: string | null;
};

const ORDER_SUMMARY_FIELDS =
  "id,order_number,status,currency,total,created_at,fulfillment_status,payment_method";

function customerOrderPage(
  client: CommerceClient,
  fields: string,
  ownerId: string,
  offset: number,
  count: number,
) {
  return client
    .from("commerce_orders")
    .select(fields)
    .eq("owner_id", ownerId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + count - 1);
}

export function listGen3Orders(
  client: CommerceClient,
  ownerId: string,
  offset: number,
  count: number,
) {
  return customerOrderPage(
    client,
    ORDER_SUMMARY_FIELDS,
    ownerId,
    offset,
    count,
  ).overrideTypes<Gen3OrderSummary[], { merge: false }>();
}

export type Gen3OrderCard = Gen3OrderSummary & {
  commerce_order_items: Array<{
    variant_id: string;
    product_name: Record<string, string>;
    image_key: string | null;
    quantity: number;
    unit_price: number;
    subtotal: number;
  }>;
};

export function listGen3OrderCards(
  client: CommerceClient,
  ownerId: string,
  offset: number,
  count: number,
) {
  return customerOrderPage(
    client,
    `${ORDER_SUMMARY_FIELDS},commerce_order_items(variant_id,product_name,image_key,quantity,unit_price,subtotal)`,
    ownerId,
    offset,
    count,
  )
    .order("variant_id", { referencedTable: "commerce_order_items" })
    .limit(3, { referencedTable: "commerce_order_items" })
    .overrideTypes<Gen3OrderCard[], { merge: false }>();
}

export type Gen3ShippingSelection = {
  address: Record<string, string>;
  billingAddress?: Record<string, string> | null;
  options: Record<string, number>;
  fee: number;
};

export function checkoutGen3ShippingCart(
  client: CommerceClient,
  requestId: string,
  selected: Record<string, number>,
  shipping: Gen3ShippingSelection,
  payment?: CheckoutPaymentChoice,
) {
  return client.rpc("checkout_selected_shipping_cart", {
    request_id: requestId,
    selected,
    address: shipping.address,
    selected_options: shipping.options,
    expected_shipping_fee: shipping.fee,
    ...paymentChoiceArgs({
      ...payment,
      billingAddress: payment?.billingAddress ?? shipping.billingAddress,
    }),
  });
}

export type Gen3PickupSelection = {
  pointId: string;
  contact: { firstName: string; lastName: string; phone: string };
};

export function checkoutGen3PickupCart(
  client: CommerceClient,
  requestId: string,
  selected: Record<string, number>,
  pickup: Gen3PickupSelection,
  payment?: CheckoutPaymentChoice,
) {
  return client.rpc("checkout_selected_pickup_cart", {
    request_id: requestId,
    selected,
    point_id: pickup.pointId,
    contact: pickup.contact,
    ...paymentChoiceArgs(payment),
  });
}

export function checkoutGen3CartWithCoupon(
  client: CommerceClient,
  requestId: string,
  selected: Record<string, number>,
  couponCode: string,
  fulfillment?: Gen3ShippingSelection | Gen3PickupSelection,
  payment?: CheckoutPaymentChoice,
) {
  const delivery = !fulfillment
    ? {}
    : "pointId" in fulfillment
      ? { point_id: fulfillment.pointId, contact: fulfillment.contact }
      : {
          address: fulfillment.address,
          selected_options: fulfillment.options,
          expected_shipping_fee: fulfillment.fee,
        };
  return client.rpc("checkout_cart_with_coupon", {
    request_id: requestId,
    selected,
    coupon_code: couponCode,
    ...delivery,
    ...paymentChoiceArgs({
      ...payment,
      billingAddress:
        payment?.billingAddress ??
        (fulfillment && "billingAddress" in fulfillment
          ? fulfillment.billingAddress
          : null),
    }),
  });
}
