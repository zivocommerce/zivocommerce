import { v4 as uuidv4 } from "uuid";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

export type SupportTicket = {
  id: string;
  owner: string;
  ticketNumber: string;
  source: string;
  category: string;
  subject: string;
  status: string;
  userEmail: string;
  orderNumber: string | null;
  lastMessageAt: string;
  lastMessageBy: string;
  createdAt: string;
  updatedAt: string;
};
export type TicketMessage = {
  id: string;
  ticketId: string;
  body: string;
  attachmentKeys: string[];
  authorType: string;
  authorName: string | null;
  createdAt: string;
};

const TICKET_FIELDS =
  "id,owner:owner_id,ticketNumber:ticket_number,source,category,subject,status,userEmail:user_email,orderNumber:order_number,lastMessageAt:last_message_at,lastMessageBy:last_message_by,createdAt:created_at,updatedAt:updated_at";

export async function listGen3SupportTickets(
  owner?: string,
): Promise<SupportTicket[]> {
  const client = getGen3BrowserClient();
  const rows = new Map<string, SupportTicket>();
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const query = client
      .from("support_tickets")
      .select(TICKET_FIELDS)
      .order("last_message_at", { ascending: false })
      .order("id")
      .range(offset, offset + pageSize - 1);
    if (owner !== undefined) query.eq("owner_id", owner);
    const { data, error } = await query.overrideTypes<
      SupportTicket[],
      { merge: false }
    >();
    if (error) throw error;
    for (const row of data) rows.set(row.id, row);
    if (data.length < pageSize) return [...rows.values()];
  }
}

export async function getGen3SupportConversation(
  ticketId: string,
  owner?: string,
  previous?: { ticket: SupportTicket | null; messages: TicketMessage[] },
) {
  const client = getGen3BrowserClient();
  const query = client
    .from("support_tickets")
    .select(TICKET_FIELDS)
    .eq("id", ticketId);
  if (owner !== undefined) query.eq("owner_id", owner);
  const { data: ticket, error: ticketError } = await query
    .maybeSingle()
    .overrideTypes<SupportTicket | null, { merge: false }>();
  if (ticketError) throw ticketError;
  if (!ticket) return { ticket, messages: [] as TicketMessage[] };
  const cached =
    previous?.ticket?.id === ticket.id && previous.ticket.owner === ticket.owner
      ? previous
      : undefined;
  if (cached?.ticket && cached.ticket.lastMessageAt === ticket.lastMessageAt) {
    return cached.ticket.updatedAt === ticket.updatedAt &&
      cached.ticket.status === ticket.status
      ? cached
      : { ticket, messages: cached.messages };
  }
  const existing = cached?.messages ?? [];
  const cursor = existing.at(-1)?.createdAt;
  const messages = new Map(existing.map((message) => [message.id, message]));
  const pageSize = 100;
  for (let offset = 0; ; offset += pageSize) {
    const messageQuery = client
      .from("support_ticket_messages")
      .select(
        "id,ticketId:ticket_id,body,attachmentKeys:attachment_keys,authorType:author_type,authorName:author_name,createdAt:created_at",
      )
      .eq("ticket_id", ticketId);
    // Include the boundary so messages sharing a timestamp are not lost.
    if (cursor) messageQuery.gte("created_at", cursor);
    const { data, error } = await messageQuery
      .order("created_at")
      .order("id")
      .range(offset, offset + pageSize - 1)
      .overrideTypes<TicketMessage[], { merge: false }>();
    if (error) throw error;
    for (const message of data) messages.set(message.id, message);
    if (data.length < pageSize)
      return { ticket, messages: [...messages.values()] };
  }
}

export async function createGen3SupportTicket(input: {
  ticketId: string;
  owner?: string;
  category: string;
  subject: string;
  body: string;
  orderNumber?: string;
  attachmentKeys?: string[];
}) {
  const { error } = await getGen3BrowserClient().rpc(
    "create_gen3_support_ticket",
    {
      target_ticket: input.ticketId,
      target_owner: input.owner ?? null,
      ticket_category: input.category,
      ticket_subject: input.subject,
      message_body: input.body,
      order_reference: input.orderNumber ?? null,
      attachments: input.attachmentKeys ?? [],
    },
  );
  if (error) throw new Error(error.message, { cause: error });
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event("zivo-case-updated"));
}

export async function replyGen3SupportTicket(
  ticketId: string,
  body: string,
  attachmentKeys: string[],
  asAdmin: boolean,
) {
  const { error } = await getGen3BrowserClient().rpc(
    "reply_gen3_support_ticket",
    {
      target_ticket: ticketId,
      request_id: uuidv4(),
      message_body: body,
      attachments: attachmentKeys,
      as_admin: asAdmin,
    },
  );
  if (error) throw new Error(error.message, { cause: error });
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event("zivo-case-updated"));
}

export async function setGen3SupportTicketStatus(
  ticketId: string,
  status: string,
  asAdmin: boolean,
) {
  const { error } = await getGen3BrowserClient().rpc(
    "set_gen3_support_ticket_status",
    {
      target_ticket: ticketId,
      next_status: status,
      as_admin: asAdmin,
    },
  );
  if (error) throw new Error(error.message, { cause: error });
  if (typeof window !== "undefined")
    window.dispatchEvent(new Event("zivo-case-updated"));
}
