import {
  readGen3RequestAdmin,
  getGen3AuthenticatedServerClient,
} from "@/lib/admin/gen3AdminAccess.server";
import { withMailSettings } from "@/lib/config/runtimeSecrets.server";
import { RUNTIME_SECRET_CONFIG_KEYS as keys } from "@/lib/config/runtimeSecretFlags";
import {
  EMAIL_MODULE_CONFIG_KEYS as mail,
  orderMailIssue,
  DEFAULT_ORDER_EMAIL_STATUSES,
} from "@/config/emailModule";

export async function GET(request: Request) {
  const { access, token } = await readGen3RequestAdmin(request);
  if (access !== "admin" || !token) return new Response(null, { status: 403 });
  const { data, error } = await getGen3AuthenticatedServerClient(token).rpc(
    "get_gen3_email_settings",
  );
  if (error) return new Response(null, { status: 502 });
  const config = withMailSettings(
    (data as { values: Record<string, string> }).values,
  );
  const flags = Object.fromEntries(
    Object.entries(keys)
      .filter(([, key]) => key.startsWith("email."))
      .map(([name, key]) => [name, Boolean(config[key]?.trim())]),
  );
  const issue = orderMailIssue({
    smtpHost: config[keys.smtpHost] ?? "",
    smtpPort: config[keys.smtpPort] ?? "",
    smtpUsername: config[keys.smtpUsername] ?? "",
    emailFromAddress: config[keys.emailFromAddress] ?? "",
    passwordConfigured: flags.smtpPassword,
    statuses: DEFAULT_ORDER_EMAIL_STATUSES,
  });
  const values = Object.fromEntries(
    [mail.imapEnabled, mail.orderStatusEnabled, mail.orderStatusStatuses].map(
      (key) => [key, config[key]],
    ),
  );
  return Response.json(
    { values, flags, issue },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
