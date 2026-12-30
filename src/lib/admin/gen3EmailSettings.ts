import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import type { RuntimeSecretFlags } from "@/lib/config/runtimeSecretFlags";
import type { orderMailIssue } from "@/config/emailModule";
export type EmailSettings = {
  values: Record<string, string>;
  flags: Pick<
    RuntimeSecretFlags,
    | "smtpHost"
    | "smtpPort"
    | "smtpUsername"
    | "smtpPassword"
    | "emailFromAddress"
    | "emailFromName"
    | "imapHost"
    | "imapPort"
  >;
  issue: ReturnType<typeof orderMailIssue>;
};

export async function getGen3EmailSettings(): Promise<EmailSettings> {
  const response = await fetch("/api/admin/email/settings", {
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Email settings unavailable");
  return response.json();
}

export async function saveGen3EmailSettings(
  settings: { key: string; value: string }[],
) {
  if (settings.length === 0) return;
  const { error } = await getGen3BrowserClient().rpc(
    "save_gen3_email_settings",
    {
      settings: Object.fromEntries(
        settings.map(({ key, value }) => [key, value]),
      ),
    },
  );
  if (error) throw new Error(error.message, { cause: error });
}
