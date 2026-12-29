import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { ORDER_ID_PATTERN } from "@/lib/commerce/gen3Stripe.server";
import {
  getGen3AuthenticatedServerClient,
  readGen3SessionToken,
} from "@/lib/admin/gen3AdminAccess.server";

export type PayableOrder = {
  id: string;
  status: string;
  currency: string;
  total: string;
  paymentDueAt: string;
};

export async function loadPayableOrder(
  request: Request,
  body: { orderId?: unknown; accessToken?: unknown },
): Promise<PayableOrder | Response> {
  if (
    typeof body.orderId !== "string" ||
    !ORDER_ID_PATTERN.test(body.orderId)
  ) {
    return Response.json({ message: "Invalid order ID" }, { status: 400 });
  }
  const sessionToken = await readGen3SessionToken(request).catch(() => null);
  const accessToken =
    typeof body.accessToken === "string" ? body.accessToken : "";

  if (sessionToken) {
    const client = getGen3AuthenticatedServerClient(sessionToken);
    const order = await client
      .rpc("read_owned_order_for_payment", { target_id: body.orderId })
      .maybeSingle()
      .overrideTypes<
        {
          id: string;
          status: string;
          currency: string;
          total_text: string;
          payment_due_at: string;
        } | null,
        { merge: false }
      >();
    if (order.status === 401 || order.status === 403) {
      return Response.json({ message: "Sign-in required" }, { status: 401 });
    }
    if (order.error) {
      return Response.json(
        { message: "Unable to read order" },
        { status: 502 },
      );
    }
    if (!order.data) {
      return Response.json({ message: "Order not found" }, { status: 404 });
    }
    return {
      id: order.data.id,
      status: order.data.status,
      currency: order.data.currency,
      total: order.data.total_text,
      paymentDueAt: order.data.payment_due_at,
    };
  }

  if (accessToken.length >= 16) {
    const client = createClientFromEnv({
      awsCredentialsProvider: fromNodeProviderChain(),
    });
    const order = await client.rpc("read_guest_order_for_payment", {
      target_id: body.orderId,
      access_token: accessToken,
    });
    if (order.error) {
      return Response.json(
        { message: "Unable to read order" },
        { status: 502 },
      );
    }
    const data = order.data as {
      id: string;
      status: string;
      currency: string;
      total: string | number;
      paymentDueAt: string;
    } | null;
    if (!data)
      return Response.json({ message: "Order not found" }, { status: 404 });
    return {
      id: data.id,
      status: data.status,
      currency: data.currency,
      total: String(data.total),
      paymentDueAt: data.paymentDueAt,
    };
  }

  return Response.json({ message: "Sign-in required" }, { status: 401 });
}

export function payableOrderResponse(
  order: PayableOrder | Response,
): order is PayableOrder {
  return !(order instanceof Response);
}
