import { after } from "next/server";
import { scheduledEmail } from "@/lib/jobs/email";
import type { PaymentProviderId } from "@/config/paymentProviders";
import type { createClient } from "@aws-amplifygen3/backend-client-js";

type PaymentClient = ReturnType<typeof createClient>;

export type CapturedGen3Payment = {
  orderId: string;
  provider: PaymentProviderId;
  eventReference: string;
  paymentReference: string;
  /** Exact decimal amount in the order currency's major unit. */
  amount: string;
  currency: string;
};

/** Pass a service-role client and an already verified provider capture. */
export async function recordGen3CapturedPayment(
  client: PaymentClient,
  capture: CapturedGen3Payment,
) {
  const result = await client.rpc("record_order_payment", {
    target_id: capture.orderId,
    payment_provider: capture.provider,
    event_ref: capture.eventReference,
    payment_ref: capture.paymentReference,
    captured_amount: capture.amount,
    captured_currency: capture.currency,
  });
  // Local jobs use Mailpit and must never contact the store SMTP server.
  const backend = process.env.AMPLIFY_BACKEND_URL;
  const local =
    !backend ||
    /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(backend);
  if (!local && !result.error && result.data === "APPLIED") {
    // Payment is committed. Mail failures must never change the provider response.
    try {
      after(async () => {
        try {
          await scheduledEmail(client, undefined, capture.orderId);
        } catch {
          // scheduledEmail logs the failed stage. Unclaimed jobs stay queued.
        }
      });
    } catch {
      console.error("ORDER_MAIL_FAILURE: unable to schedule after payment");
    }
  }
  return result;
}
