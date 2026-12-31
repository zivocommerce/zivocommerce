import { getEmailTemplate, htmlToPlainText } from "@/lib/kit/emailTemplate";
import {
  getOrderEmailTemplate,
  renderOrderEmailTemplate,
} from "@/lib/kit/orderEmailTemplates";
import {
  getSiteDisplayName,
  mergeSiteSettingsFromConfig,
} from "@/config/siteSettings";
import { resolveOrderEmailLocale } from "@/lib/kit/orderEmailLocale";
import {
  createGen3SmtpTransport,
  SMTP_EMAIL_ADDRESS,
} from "@/lib/email/gen3Smtp.server";
import { withMailSettings } from "@/lib/config/runtimeSecrets.server";

import { createTransport, type Transporter } from "nodemailer";
import type { JobClient } from "./client";
type OrderEmail = {
  id: string;
  orderId: string;
  orderNumber?: string | null;
  status: string;
  email: string | null;
  language: string | null;
  trackingNumber: string | null;
  carrier: string | null;
};

type Mailer = {
  config: Record<string, string>;
  address: string;
  siteUrl: string;
  transporter: Transporter;
};
export async function prepareMailer(
  client: JobClient,
  options: { localPort?: number; siteUrl?: string } = {},
): Promise<Mailer | null> {
  if ("localPort" in options) {
    const port = options.localPort;
    if (!port || !Number.isInteger(port) || port < 1 || port > 65535)
      throw new Error("Invalid Mailpit port");
    const branding = await client.rpc("read_storefront_config", {
      requested_keys: ["site.name", "site.names", "site.url", "site.tagline"],
    });
    const config =
      branding.error || !branding.data || typeof branding.data !== "object"
        ? {}
        : Object.fromEntries(
            Object.entries(branding.data as Record<string, unknown>).filter(
              (entry): entry is [string, string] =>
                typeof entry[1] === "string",
            ),
          );
    return {
      config,
      address: "orders@example.test",
      siteUrl: options.siteUrl || config["site.url"] || "http://localhost",
      transporter: createTransport({
        host: "127.0.0.1",
        port,
        ignoreTLS: true,
        connectionTimeout: 3000,
        socketTimeout: 10000,
        disableFileAccess: true,
        disableUrlAccess: true,
      }),
    };
  }
  const settings = await client.rpc("get_gen3_smtp_config");
  if (settings.error) throw new Error("SMTP settings unavailable");
  const config = withMailSettings(
    (settings.data ?? {}) as Record<string, string>,
  );
  const address =
    config["email.fromAddress"] || config["email.smtpUsername"] || "";
  const siteUrl = config["site.url"] || options.siteUrl;
  if (
    !siteUrl ||
    !SMTP_EMAIL_ADDRESS.test(address) ||
    !config["email.smtpHost"] ||
    !config["email.smtpUsername"] ||
    !config["email.smtpPassword"]
  )
    return null;
  return {
    config,
    address,
    siteUrl,
    transporter: await createGen3SmtpTransport(config),
  };
}
async function sendOne(
  client: JobClient,
  { config, address, siteUrl, transporter }: Mailer,
) {
  const claimed = await client.rpc("claim_gen3_order_email");
  if (claimed.error) throw claimed.error;
  const job = claimed.data as OrderEmail | null;
  if (!job) return "idle";
  const locale = resolveOrderEmailLocale(job.language);
  const template = getOrderEmailTemplate(job.status, locale);
  const recipient = job.email?.trim() ?? "";
  if (!template || !SMTP_EMAIL_ADDRESS.test(recipient)) {
    console.warn("Order email skipped", {
      id: job.id,
      reason: template ? "invalid-recipient" : "missing-template",
    });
    return "skipped";
  }

  const siteName = getSiteDisplayName(
    mergeSiteSettingsFromConfig(config),
    locale,
  );
  const rendered = renderOrderEmailTemplate(template, {
    orderNumber: job.orderNumber?.trim() || job.orderId,
    siteName,
    trackingNumber: job.trackingNumber ?? undefined,
    carrier: job.carrier ?? undefined,
    locale,
  });
  const subject = rendered.subject.replace(/[\r\n]+/g, " ");
  const html = getEmailTemplate(rendered.body, {
    siteName,
    siteUrl: config["site.url"] || siteUrl,
    tagline: config["site.tagline"] || "",
    locale,
  });
  const text = htmlToPlainText(rendered.body);
  const table = client.from("admin_outbound_email");
  const reserved = await table.insert({
    id: job.id,
    sent_by: "system",
    from_address: address,
    to_address: recipient,
    subject,
    body_text: text,
    body_html: html,
  });
  if (reserved.error) throw reserved.error;

  let messageId: string;
  try {
    const sent = await transporter.sendMail({
      from: { address, name: config["email.fromName"] || siteName },
      to: { address: recipient, name: "" },
      subject,
      text,
      html,
    });
    messageId = sent.messageId;
  } catch (error) {
    const rejected =
      error &&
      typeof error === "object" &&
      (("code" in error && error.code === "EAUTH") ||
        ("responseCode" in error &&
          typeof error.responseCode === "number" &&
          error.responseCode >= 400));
    if (rejected) {
      const failed = await table.update({ status: "FAILED" }).eq("id", job.id);
      if (failed.error) throw failed.error;
    }
    return rejected ? "failed" : "unconfirmed";
  }
  const saved = await table
    .update({
      status: "SENT",
      provider_message_id: messageId,
      sent_at: new Date().toISOString(),
    })
    .eq("id", job.id);
  if (saved.error) throw saved.error;

  return "sent";
}
export async function runEmail(
  client: JobClient,
  mailer: Mailer | null,
  limit = 10,
) {
  if (!mailer) return { status: "smtp-unconfigured", sent: 0 };
  await mailer.transporter.verify();
  const deadline = Date.now() + 30_000;
  let sent = 0;
  let skipped = false;
  // Count every claim against the batch limit, including invalid recipients.
  for (let attempt = 0; attempt < limit && Date.now() < deadline; attempt++) {
    const status = await sendOne(client, mailer);
    if (status === "skipped") {
      skipped = true;
      continue;
    }
    if (status === "idle") {
      if (!sent && !skipped) return { status, sent };
      break;
    }
    if (status !== "sent") return { status, sent };
    sent++;
  }
  return { status: skipped ? "skipped" : "sent", sent };
}
type MailOptions = Parameters<typeof prepareMailer>[1];

export async function deliverPendingEmail(
  client: JobClient,
  options?: MailOptions | (() => MailOptions),
  limit = 10,
) {
  const pending = await client.rpc("has_pending_gen3_order_email");
  if (pending.error || typeof pending.data !== "boolean")
    throw new Error("Order mail queue unavailable");
  if (!pending.data) return { status: "idle", sent: 0 };

  const mailer = await prepareMailer(
    client,
    typeof options === "function" ? options() : options,
  );
  return runEmail(client, mailer, limit);
}

export async function scheduledEmail(
  client: JobClient,
  options?: Parameters<typeof deliverPendingEmail>[1],
) {
  const result = await deliverPendingEmail(client, options);
  console.info(JSON.stringify({ job: "order-email", ...result }));
  if (!["idle", "sent", "smtp-unconfigured"].includes(result.status))
    throw new Error("Order email delivery requires review");
}
