import { mailpitPort } from "./mailpit";
import { readFileSync } from "node:fs";
import { localBackend } from "../src/lib/jobs/client";
import { runOrders } from "../src/lib/jobs/orders";
import { runExpiration } from "../src/lib/jobs/expiration";
import { scheduledEmail } from "../src/lib/jobs/email";
import { runStats, storeZone } from "../src/lib/jobs/stats";
import {
  jobIntervalsMs,
  schedule,
  scheduleStats,
} from "../src/lib/jobs/schedule";

async function main() {
  const { local, project } = JSON.parse(
    readFileSync("amplify.local.json", "utf8"),
  );
  const client = localBackend(local.endpoint);
  const mailOptions = () => ({
    localPort: mailpitPort(project.name),
    siteUrl: "http://localhost:" + local.frontend_port,
  });
  const command = process.argv[2];
  if (command === "expire-orders") return runExpiration(client);
  if (command === "order-email") return scheduledEmail(client, mailOptions);
  if (command === "dev" || command === "aggregate-stats") {
    if (command === "aggregate-stats") {
      console.info(
        await runStats(
          client,
          await storeZone(client),
          new Date(),
          process.argv[3],
        ),
      );
      return;
    }
    const stops = [
      schedule({
        name: "orders",
        intervalMs: jobIntervalsMs.orders,
        run: () => runOrders(client, mailOptions),
      }),
    ];
    stops.push(
      scheduleStats(async (time) => {
        console.info(await runStats(client, await storeZone(client), time));
      }),
    );
    const stop = () => stops.forEach((cancel) => cancel());
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    return;
  }
  throw new Error("Unknown job");
}
main().catch(() => {
  console.error(
    "Local job failed. Check the local stack, migrations, Mailpit and date arguments.",
  );
  process.exitCode = 1;
});
