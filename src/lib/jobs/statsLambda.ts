import { cloudBackend } from "./client";
import { runStats, storeZone } from "./stats";
export async function handler(event: { scheduledTime?: string }) {
  const client = cloudBackend();
  const zone = await storeZone(client);
  console.info(
    await runStats(
      client,
      zone,
      event.scheduledTime ? new Date(event.scheduledTime) : new Date(),
    ),
  );
}
