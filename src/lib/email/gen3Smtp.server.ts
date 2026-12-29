import { isIP } from "node:net";
import { createTransport } from "nodemailer";
import { resolvePublicMailHost } from "./resolvePublicMailHost.server";

export { SMTP_EMAIL_ADDRESS } from "@/config/emailModule";

export async function createGen3SmtpTransport(config: Record<string, string>) {
  const host = config["email.smtpHost"]?.trim();
  const user = config["email.smtpUsername"];
  const pass = config["email.smtpPassword"];
  const port = Number(config["email.smtpPort"] || "465");
  if (
    !host ||
    !user ||
    !pass ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error("SMTP is not configured");
  }
  const address = await resolvePublicMailHost(host);

  // Pin the resolved address and validate the TLS certificate against the configured host.
  return createTransport({
    host: address,
    port,
    secure: port === 465,
    requireTLS: port !== 465,
    tls: isIP(host) ? {} : { servername: host },
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  });
}
