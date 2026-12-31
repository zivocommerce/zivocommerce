import { isOrderSample, renderOrderSample } from "@/lib/kit/orderMail";
import { mergeSiteSettingsFromConfig } from "@/config/siteSettings";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { renderAdminEmailHtml } from "@/lib/kit/emailTemplate";
import {
  getGen3AuthenticatedServerClient,
  readGen3RequestAdmin,
} from "@/lib/admin/gen3AdminAccess.server";
import {
  createGen3SmtpTransport,
  SMTP_EMAIL_ADDRESS,
} from "@/lib/email/gen3Smtp.server";
import { withMailSettings } from "@/lib/config/runtimeSecrets.server";

export const runtime = "nodejs";

function failure(message: string, status: number) {
  return Response.json({ message }, { status });
}

function errorField(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" && value.trim()
    ? value.trim().slice(0, 300)
    : undefined;
}

function logSendFailure(stage: string, error: unknown) {
  const detail =
    error && typeof error === "object"
      ? (error as {
          name?: unknown;
          message?: unknown;
          code?: unknown;
          errno?: unknown;
          syscall?: unknown;
        })
      : null;
  console.error("Gen 3 admin email operation failed", {
    stage,
    name:
      errorField(detail?.name) ??
      (error instanceof Error ? error.name : undefined),
    message:
      errorField(detail?.message) ??
      (typeof error === "string" ? errorField(error) : undefined),
    code: errorField(detail?.code),
    errno: errorField(detail?.errno),
    syscall: errorField(detail?.syscall),
  });
}

const MAX_REQUEST_BYTES = 128 * 1024;

async function readEmailBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_REQUEST_BYTES) {
        await reader.cancel();
        return undefined;
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks, size).toString("utf8"));
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  let stage = "authorize";
  try {
    const { access, token } = await readGen3RequestAdmin(request);
    if (access !== "admin" || !token)
      return failure("Administrator required", access === "denied" ? 403 : 401);
    const actor = await getGen3AuthenticatedServerClient(token).rpc(
      "get_gen3_admin_actor",
    );
    if (actor.status === 401) return failure("Sign-in required", 401);
    if (actor.status === 403 || actor.error?.code === "42501")
      return failure("Administrator required", 403);
    if (actor.error || typeof actor.data !== "string")
      return failure("Authorization unavailable", 503);

    if (Number(request.headers.get("content-length")) > MAX_REQUEST_BYTES)
      return failure("Email is too large", 413);
    const body = await readEmailBody(request);
    if (body === undefined) return failure("Email is too large", 413);
    const id = body?.id;
    const recipient =
      typeof body?.toEmail === "string" ? body.toEmail.trim() : "";
    const sample: unknown = body?.sample;
    if (sample !== undefined && !isOrderSample(sample))
      return failure("Invalid template", 400);
    const draftSubject =
      typeof body?.subject === "string" ? body.subject.trim() : "";
    const draftText =
      typeof body?.bodyText === "string" ? body.bodyText.trim() : "";
    if (
      typeof id !== "string" ||
      !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id) ||
      recipient.length > 254 ||
      !SMTP_EMAIL_ADDRESS.test(recipient) ||
      (!sample &&
        (!draftSubject ||
          draftSubject.length > 255 ||
          /[\r\n]/.test(draftSubject) ||
          !draftText ||
          draftText.length > 32_000))
    ) {
      return failure("Invalid email input", 400);
    }

    stage = "backend";
    const client = createClientFromEnv({
      awsCredentialsProvider: fromNodeProviderChain(),
    });
    const table = client.from("admin_outbound_email");
    stage = "lookup";
    const previous = await table
      .select("status")
      .eq("id", id)
      .eq("sent_by", actor.data)
      .maybeSingle();
    if (previous.error) throw previous.error;
    if (previous.data?.status === "SENT")
      return Response.json({ ok: true, id, status: "SENT" });
    if (previous.data)
      return failure(
        "Email already submitted. Check its status before trying again.",
        409,
      );

    stage = "smtp-config";
    const { data, error } = await client.rpc("get_gen3_smtp_config");
    if (error) throw error;
    const config = withMailSettings(data as Record<string, string>);
    const from =
      config["email.fromAddress"] || config["email.smtpUsername"] || "";
    if (
      !SMTP_EMAIL_ADDRESS.test(from) ||
      !config["email.smtpHost"] ||
      !config["email.smtpPassword"] ||
      !config["email.smtpUsername"]
    ) {
      console.error("Gen 3 admin email SMTP is not configured", {
        stage,
        hasHost: Boolean(config["email.smtpHost"]),
        hasPort: Boolean(config["email.smtpPort"]),
        hasUsername: Boolean(config["email.smtpUsername"]),
        hasPassword: Boolean(config["email.smtpPassword"]),
        hasFromAddress: SMTP_EMAIL_ADDRESS.test(from),
      });
      return failure("SMTP is not configured", 503);
    }
    stage = "smtp-connect";
    const transporter = await createGen3SmtpTransport(config);
    const name =
      config["email.fromName"] || config["site.name"] || "zivocommerce";
    const preview = sample
      ? renderOrderSample(
          mergeSiteSettingsFromConfig({
            ...config,
            "site.url": config["site.url"] || new URL(request.url).origin,
          }),
          sample,
        )
      : null;
    const subject = preview?.subject ?? draftSubject;
    const text = preview?.text ?? draftText;
    if (subject.length > 255 || text.length > 32_000)
      return failure("Email is too large", 400);
    const html =
      preview?.html ??
      renderAdminEmailHtml(
        text,
        body.wrapTemplate === false
          ? null
          : {
              siteName: config["site.name"] || name,
              siteUrl: config["site.url"] || new URL(request.url).origin,
              tagline: config["site.tagline"] || "",
            },
      );
    stage = "reserve";
    const reserved = await table.insert({
      id,
      sent_by: actor.data,
      from_address: from,
      to_address: recipient,
      subject,
      body_text: text,
      body_html: html,
    });
    if (reserved.error?.code === "23505")
      return failure("Email already submitted", 409);
    if (reserved.error) throw reserved.error;

    let messageId: string | undefined;
    stage = "deliver";
    try {
      const sent = await transporter.sendMail({
        from: { name, address: from },
        to: { address: recipient, name: "" },
        subject,
        text,
        html,
      });
      messageId = sent.messageId;
    } catch (error) {
      const code =
        error && typeof error === "object" && "code" in error
          ? error.code
          : null;
      const rejected =
        code === "EAUTH" ||
        (error &&
          typeof error === "object" &&
          "responseCode" in error &&
          typeof error.responseCode === "number" &&
          error.responseCode >= 400);
      if (!rejected) {
        logSendFailure(stage, error);
        return failure(
          "Mail delivery could not be confirmed. Check before sending again.",
          502,
        );
      }
      logSendFailure(stage, error);
      stage = "mark-failed";
      const saved = await table.update({ status: "FAILED" }).eq("id", id);
      if (saved.error) throw saved.error;
      return failure(
        code === "EAUTH"
          ? "SMTP authentication failed"
          : "SMTP rejected the email",
        422,
      );
    }

    stage = "mark-sent";
    const saved = await table
      .update({
        status: "SENT",
        provider_message_id: messageId,
        sent_at: new Date().toISOString(),
      })
      .eq("id", id);
    if (saved.error) throw saved.error;
    return Response.json({ ok: true, id, status: "SENT" });
  } catch (error) {
    logSendFailure(stage, error);
    return failure("Email operation could not be completed", 502);
  }
}
