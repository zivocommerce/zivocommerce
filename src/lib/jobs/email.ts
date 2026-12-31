import type { OrderEmailLineItem } from "@/lib/kit/orderEmailTemplates";
import { renderOrderMail } from "@/lib/kit/orderMail";
import { mergeSiteSettingsFromConfig } from "@/config/siteSettings";
import { resolveOrderEmailLocale } from "@/lib/kit/orderEmailLocale";
import {
  createGen3SmtpTransport,
  SMTP_EMAIL_ADDRESS,
} from "@/lib/email/gen3Smtp.server";
import { withMailSettings } from "@/lib/config/runtimeSecrets.server";

import { createTransport, type Transporter } from "nodemailer";
import type { JobClient } from "./client";
type MailTrace = {
  stage: string;
  notificationId?: string;
  status?: number;
  smtpCode?: string;
  smtpResponse?: number;
};

function safeCode(value: unknown) {
  return typeof value === "string" &&
    /^(?:[0-9A-Z]{5}|PGRST[0-9A-Z]{3}|E[A-Z_]{2,24})$/.test(value)
    ? value
    : undefined;
}

function mailFailure(trace: MailTrace, error: unknown) {
  const detail = (error && typeof error === "object" ? error : {}) as Record<
    string,
    unknown
  >;
  console.error(
    "ORDER_MAIL_FAILURE " +
      JSON.stringify({
        ...trace,
        code: safeCode(detail.code),
        status:
          typeof detail.status === "number" ? detail.status : trace.status,
        responseCode:
          typeof detail.responseCode === "number"
            ? detail.responseCode
            : undefined,
        networkCode: safeCode(
          (detail.cause as { code?: unknown } | undefined)?.code,
        ),
        fetchFailed:
          detail.message === "Failed to fetch" ||
          detail.message === "fetch failed",
      }),
  );
}

type OrderEmail = {
  id: string;
  orderId: string;
  orderNumber?: string | null;
  currency?: string;
  items?: OrderEmailLineItem[];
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
  if (settings.error) throw settings.error;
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
  trace: MailTrace,
  paidOrderId?: string,
) {
  trace.stage = "claim";
  delete trace.notificationId;
  const claimed = paidOrderId
    ? await client.rpc("claim_gen3_payment_email", {
        target_order: paidOrderId,
      })
    : await client.rpc("claim_gen3_order_email");
  if (claimed.error) throw claimed.error;
  const job = claimed.data as OrderEmail | null;
  if (!job) return "idle";
  trace.notificationId = job.id;
  trace.stage = "render";
  const locale = resolveOrderEmailLocale(job.language);
  const recipient = job.email?.trim() ?? "";
  const mail = renderOrderMail(
    mergeSiteSettingsFromConfig({
      ...config,
      "site.url": config["site.url"] || siteUrl,
    }),
    locale,
    {
      status: job.status,
      items: job.items,
      currency: job.currency,
      orderNumber: job.orderNumber?.trim() || job.orderId,
      trackingNumber: job.trackingNumber ?? undefined,
      carrier: job.carrier ?? undefined,
    },
  );
  if (!mail || !SMTP_EMAIL_ADDRESS.test(recipient)) {
    console.warn("Order email skipped", {
      id: job.id,
      reason: mail ? "invalid-recipient" : "missing-template",
    });
    return "skipped";
  }
  const { siteName, subject, text, html } = mail;
  const table = client.from("admin_outbound_email");
  trace.stage = "outbox-insert";
  const reserved = await table.insert({
    id: job.id,
    sent_by: "system",
    from_address: address,
    to_address: recipient,
    subject,
    body_text: text,
    body_html: html,
  });
  if (reserved.error) {
    if ("status" in reserved && typeof reserved.status === "number")
      trace.status = reserved.status;
    throw reserved.error;
  }
  trace.stage = "smtp-send";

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
    const detail = error as { code?: unknown; responseCode?: unknown } | null;
    trace.smtpCode = safeCode(detail?.code);
    if (typeof detail?.responseCode === "number")
      trace.smtpResponse = detail.responseCode;
    const rejected =
      error &&
      typeof error === "object" &&
      (("code" in error && error.code === "EAUTH") ||
        ("responseCode" in error &&
          typeof error.responseCode === "number" &&
          error.responseCode >= 400));
    if (rejected) {
      trace.stage = "outbox-mark-failed";
      const failed = await table.update({ status: "FAILED" }).eq("id", job.id);
      if (failed.error) throw failed.error;
    }
    trace.stage = "smtp-send";
    return rejected ? "failed" : "unconfirmed";
  }
  trace.stage = "outbox-mark-sent";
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
  trace: MailTrace = { stage: "queue" },
  paidOrderId?: string,
) {
  if (!mailer) return { status: "smtp-unconfigured", sent: 0 };
  trace.stage = "smtp-verify";
  await mailer.transporter.verify();
  const deadline = Date.now() + 30_000;
  let sent = 0;
  let skipped = false;
  // Count every claim against the batch limit, including invalid recipients.
  for (let attempt = 0; attempt < limit && Date.now() < deadline; attempt++) {
    const status = await sendOne(client, mailer, trace, paidOrderId);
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
  trace: MailTrace = { stage: "queue" },
  paidOrderId?: string,
) {
  const pending = await client.rpc("has_pending_gen3_order_email");
  if (pending.error || typeof pending.data !== "boolean")
    throw Object.assign(new Error("Order mail queue unavailable"), {
      code: pending.error?.code,
    });
  if (!pending.data) return { status: "idle", sent: 0 };

  trace.stage = "prepare-mailer";
  const mailer = await prepareMailer(
    client,
    typeof options === "function" ? options() : options,
  );
  return runEmail(client, mailer, paidOrderId ? 1 : limit, trace, paidOrderId);
}

export async function scheduledEmail(
  client: JobClient,
  options?: Parameters<typeof deliverPendingEmail>[1],
  paidOrderId?: string,
) {
  const trace: MailTrace = { stage: "queue" };
  try {
    const result = await deliverPendingEmail(
      client,
      options,
      10,
      trace,
      paidOrderId,
    );
    console.info(JSON.stringify({ job: "order-email", ...result }));
    if (!["idle", "sent", "smtp-unconfigured"].includes(result.status))
      throw new Error("Order email delivery requires review");
  } catch (error) {
    mailFailure(trace, error);
    throw error;
  }
}
