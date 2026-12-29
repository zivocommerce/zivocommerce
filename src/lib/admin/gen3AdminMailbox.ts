import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import type { EmailListPage } from "./emailListPage";
import type { EmailMessageRow } from "@/components/admin/email/EmailMessagePreviewDialog";

type Direction = "INBOUND" | "OUTBOUND";

export const ADMIN_MAIL_PAGE_SIZE = 50;

export async function listGen3AdminMail(direction: Direction, pageIndex = 0) {
  const { data, error } = await getGen3BrowserClient().rpc(
    direction === "INBOUND"
      ? "list_gen3_admin_inbox"
      : "list_gen3_admin_outbox",
    {
      cursor_at: null,
      cursor_id: null,
      page_offset: pageIndex * ADMIN_MAIL_PAGE_SIZE,
      page_limit: ADMIN_MAIL_PAGE_SIZE,
    },
  );
  if (error) throw new Error(error.message, { cause: error });
  const page = (data ?? {}) as EmailListPage<EmailMessageRow> & {
    total?: number | string;
  };
  const items = Array.isArray(page.items) ? page.items : [];
  const total = Number(page.total ?? items.length);
  return { items, total: Number.isFinite(total) ? total : items.length };
}

export async function getGen3AdminMailMessage(
  direction: Direction,
  id: string,
) {
  const { data, error } = await getGen3BrowserClient().rpc(
    direction === "INBOUND"
      ? "get_gen3_admin_inbox_message"
      : "get_gen3_admin_outbox_message",
    {
      message_id: id,
    },
  );
  if (error) throw new Error(error.message, { cause: error });
  return data as Pick<
    EmailMessageRow,
    "id" | "status" | "sentAt" | "bodyHtml" | "bodyText" | "errorMessage"
  > | null;
}

export async function countGen3UnreadInbox() {
  const { data, error } = await getGen3BrowserClient().rpc(
    "count_gen3_unread_inbox",
  );
  if (error) throw new Error(error.message, { cause: error });
  if (typeof data !== "number") throw new Error("Invalid unread response");
  return data;
}

export async function markGen3InboxRead(id?: string) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "mark_gen3_inbox_read",
    {
      message_id: id ?? null,
    },
  );
  if (error) throw new Error(error.message, { cause: error });
  if (typeof data !== "number") throw new Error("Invalid mark read response");
  return data;
}

export type AdminOrderEmailRow = EmailMessageRow & { hasMessage: boolean };

export async function listGen3AdminOrderEmails(orderId: string) {
  const { data, error } = await getGen3BrowserClient().rpc(
    "list_gen3_admin_order_emails",
    {
      target_order: orderId,
    },
  );
  if (error) throw new Error(error.message, { cause: error });
  if (!Array.isArray(data)) throw new Error("Invalid order email history");
  return data as AdminOrderEmailRow[];
}
