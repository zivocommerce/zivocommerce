import { cloudBackend } from "./client";
import { runOrders } from "./orders";
export async function handler() {
  await runOrders(cloudBackend());
}
