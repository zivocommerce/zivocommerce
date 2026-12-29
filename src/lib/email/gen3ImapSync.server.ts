import { createHash } from "node:crypto";
import { isIP } from "node:net";
import type { createClientFromEnv } from "@aws-amplifygen3/backend-client-js";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { parseEmailFlag, EMAIL_MODULE_CONFIG_KEYS } from "@/config/emailModule";
import { withSmtpPassword } from "@/lib/config/runtimeSecrets.server";
import { resolvePublicMailHost } from "./resolvePublicMailHost.server";

type Client = ReturnType<typeof createClientFromEnv>;
const BATCH_SIZE = 25;
const MAX_MESSAGE_BYTES = 1024 * 1024;

export async function syncGen3Inbox(backend: Client) {
  const settings = await backend.rpc("get_gen3_imap_config");
  if (settings.error) throw settings.error;
  const config = withSmtpPassword(settings.data as Record<string, string>);
  if (!parseEmailFlag(config[EMAIL_MODULE_CONFIG_KEYS.imapEnabled])) {
    return { status: "disabled" as const, imported: 0, hasMore: false };
  }

  const host = config[EMAIL_MODULE_CONFIG_KEYS.imapHost]?.trim().toLowerCase();
  const port = Number(config[EMAIL_MODULE_CONFIG_KEYS.imapPort] || "993");
  const user = config["email.smtpUsername"];
  const pass = config["email.smtpPassword"];
  if (
    !host ||
    !user ||
    !pass ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    return { status: "unconfigured" as const, imported: 0, hasMore: false };
  }
  const address = await resolvePublicMailHost(host);
  const imap = new ImapFlow({
    host: address,
    port,
    secure: port === 993,
    doSTARTTLS: port !== 993,
    servername: isIP(host) ? undefined : host,
    auth: { user, pass },
    logger: false,
    disableAutoIdle: true,
    connectionTimeout: 8_000,
    greetingTimeout: 8_000,
    socketTimeout: 10_000,
  });

  imap.on("error", () => {});
  try {
    await imap.connect();
    const lock = await imap.getMailboxLock("INBOX", { readOnly: true });
    try {
      const mailbox = imap.mailbox;
      if (!mailbox || mailbox.uidNext === undefined)
        throw new Error("IMAP mailbox unavailable");
      const latest = mailbox.uidNext - 1;
      const key = createHash("sha256")
        .update(
          JSON.stringify([
            host,
            port,
            user,
            "INBOX",
            String(mailbox.uidValidity),
          ]),
        )
        .digest("hex");
      const cursorTable = backend.from("admin_inbox_sync_cursor");
      const cursor = await cursorTable
        .select("last_uid")
        .eq("mailbox_key", key)
        .maybeSingle();
      if (cursor.error) throw cursor.error;
      const lastUid = Number(
        cursor.data?.last_uid ?? Math.max(0, latest - BATCH_SIZE),
      );
      let nextUid = lastUid;
      let imported = 0;
      const deadline = Date.now() + 20_000;
      if (lastUid < latest) {
        const end = Math.min(lastUid + 250, latest);
        const rows = await imap.fetchAll(
          `${lastUid + 1}:${end}`,
          {
            uid: true,
            envelope: true,
            size: true,
            internalDate: true,
          },
          { uid: true },
        );
        const pending = rows
          .filter(({ uid }) => uid > lastUid && uid <= end)
          .sort((a, b) => a.uid - b.uid);
        for (const item of pending.slice(0, BATCH_SIZE)) {
          if (Date.now() >= deadline) break;
          let text: string | null = null;
          let html: string | null = null;
          if (item.size !== undefined && item.size <= MAX_MESSAGE_BYTES) {
            const message = await imap.fetchOne(
              String(item.uid),
              {
                source: { maxLength: MAX_MESSAGE_BYTES },
              },
              { uid: true },
            );
            if (message && message.source) {
              const parsed = await simpleParser(message.source, {
                skipHtmlToText: true,
                skipTextToHtml: true,
                skipImageLinks: true,
              }).catch(() => null);
              text =
                parsed?.text?.replaceAll("\0", "").slice(0, 100_000) ?? null;
              html =
                typeof parsed?.html === "string"
                  ? parsed.html.replaceAll("\0", "").slice(0, 200_000)
                  : null;
            }
          }
          const rawDate = item.internalDate || item.envelope?.date;
          const received = rawDate ? new Date(rawDate) : new Date();
          const result = await backend.from("admin_inbound_email").insert({
            source_key: `${key}:${item.uid}`,
            from_address:
              item.envelope?.from?.[0]?.address
                ?.replaceAll("\0", "")
                .slice(0, 500) || "unknown",
            to_address:
              item.envelope?.to?.[0]?.address
                ?.replaceAll("\0", "")
                .slice(0, 500) ||
              config["email.fromAddress"] ||
              user,
            subject:
              item.envelope?.subject
                ?.replaceAll("\0", "")
                .trim()
                .slice(0, 1000) || "(no subject)",
            body_text: text,
            body_html: html,
            received_at: Number.isFinite(received.getTime())
              ? received.toISOString()
              : new Date().toISOString(),
          });
          if (result.error && result.error.code !== "23505") throw result.error;
          if (!result.error) imported++;
          nextUid = item.uid;
        }
        if (
          pending.length === 0 ||
          (pending.length <= BATCH_SIZE && nextUid === pending.at(-1)?.uid)
        ) {
          nextUid = end;
        }
      }

      if (!cursor.data) {
        const initialized = await cursorTable.insert({
          mailbox_key: key,
          last_uid: lastUid,
        });
        if (initialized.error && initialized.error.code !== "23505")
          throw initialized.error;
      }
      if (nextUid > lastUid) {
        const saved = await cursorTable
          .update({ last_uid: nextUid })
          .eq("mailbox_key", key)
          .lt("last_uid", nextUid);
        if (saved.error) throw saved.error;
      }
      return { status: "synced" as const, imported, hasMore: nextUid < latest };
    } finally {
      lock.release();
    }
  } finally {
    imap.close();
  }
}
