import type { JobClient } from "./client";
import { expireGen3PendingOrders } from "../commerce/gen3Expiration.server";
export async function runExpiration(client: JobClient) {
  const { expired, failures, hasMore } = await expireGen3PendingOrders(
    client,
    4,
  );
  console.info(
    JSON.stringify({
      job: "expire-orders",
      expired,
      failed: failures.length,
      hasMore,
    }),
  );
  if (failures.length) throw new Error("Order expiration partially failed");
}
