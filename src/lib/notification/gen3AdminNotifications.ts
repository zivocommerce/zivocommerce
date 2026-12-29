import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

export type NotificationRecipient = { profileOwner: string; email: string };
export type AdminSentNotification = {
  id: string;
  owner: string;
  ownerEmail: string;
  type: string;
  title: string;
  body: string;
  linkUrl: string | null;
  broadcastId: string | null;
  isRead: boolean;
  sentBy: string;
  createdAt: string;
};

export async function lookupGen3NotificationRecipient(
  query: { email_address: string } | { user_id: string },
) {
  const { data, error } = await getGen3BrowserClient()
    .rpc("lookup_notification_recipient", query)
    .overrideTypes<NotificationRecipient[], { merge: false }>();
  if (error) throw error;
  if (!Array.isArray(data))
    throw new Error("Invalid recipient lookup response");
  return data[0] ?? null;
}

export type SendNotificationInput = {
  request_id: string;
  target_owner: string | null;
  target_group: string | null;
  notification_type: string;
  message_title: string;
  message_body: string;
  message_link: string | null;
};

export async function sendGen3AdminNotification(
  input: SendNotificationInput,
): Promise<number> {
  const { data, error } = await getGen3BrowserClient().rpc(
    "send_admin_notification",
    input,
  );
  if (error) throw new Error(error.message, { cause: error });
  if (typeof data !== "number" || !Number.isSafeInteger(data)) {
    throw new Error("Invalid notification delivery count");
  }
  return data;
}

export async function listGen3AdminNotifications(): Promise<
  AdminSentNotification[]
> {
  const client = getGen3BrowserClient();
  const results = new Map<string, AdminSentNotification>();
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await client
      .rpc("list_admin_notification_history", {
        page_offset: offset,
        page_size: size,
      })
      .overrideTypes<AdminSentNotification[], { merge: false }>();
    if (error) throw error;
    if (!Array.isArray(data))
      throw new Error("Invalid notification history response");
    for (const row of data) results.set(row.id, row);
    if (data.length < size) return [...results.values()];
  }
}
