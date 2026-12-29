import type { JobClient } from "./client";
import { scheduledEmail } from "./email";
import { runExpiration } from "./expiration";

export async function runOrders(
  client: JobClient,
  mailOptions?: Parameters<typeof scheduledEmail>[1],
) {
  // Finish inventory and coupon release before starting any SMTP work.
  // Keep expiration errors visible to Lambda's retry policy.
  try {
    await runExpiration(client);
  } finally {
    try {
      await scheduledEmail(client, mailOptions);
    } catch {
      // Delivery may already have succeeded. Never retry the worker for mail alone.
      console.error(
        "ORDER_MAIL_FAILURE: check SMTP and claimed order messages",
      );
    }
  }
}
