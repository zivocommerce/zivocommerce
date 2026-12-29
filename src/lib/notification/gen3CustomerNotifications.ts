import type { NotificationType } from "@/config/notification";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";

export type CustomerNotification = {
  id: string;
  type: NotificationType | null;
  title: string | null;
  body: string | null;
  linkUrl: string | null;
  createdAt: string;
  readAt: string | null;
};

export const CUSTOMER_NOTIFICATION_READ = "zivo-ping-seen";

// Order status events are delivered by email only, so the inbox lists store-sent messages.
export async function listGen3CustomerNotifications(
  ownerId: string,
): Promise<CustomerNotification[]> {
  const client = getGen3BrowserClient();
  const notifications = new Map<string, CustomerNotification>();
  const size = 100;
  for (let offset = 0; ; offset += size) {
    const { data, error } = await client
      .from("customer_notifications")
      .select(
        "id,type:message_type,title,body,linkUrl:link_url,createdAt:created_at,readAt:read_at",
      )
      .eq("owner_id", ownerId)
      .is("event", null)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(offset, offset + size - 1)
      .overrideTypes<CustomerNotification[], { merge: false }>();
    if (error) throw error;
    for (const row of data) notifications.set(row.id, row);
    if (data.length < size) return [...notifications.values()];
  }
}

export async function countGen3UnreadNotifications(
  ownerId: string,
): Promise<number> {
  const { count, error } = await getGen3BrowserClient()
    .from("customer_notifications")
    .select("id", { head: true, count: "exact" })
    .eq("owner_id", ownerId)
    .is("event", null)
    .is("read_at", null);
  if (error) throw error;
  return count ?? 0;
}

export async function markGen3NotificationsRead(
  target: { target_id: string } | { through: string },
): Promise<string> {
  const { data, error } = await getGen3BrowserClient().rpc(
    "mark_customer_notifications_read",
    target,
  );
  if (error) throw error;
  if (typeof data !== "string")
    throw new Error("Notification no longer available");
  window.dispatchEvent(new Event(CUSTOMER_NOTIFICATION_READ));
  return data;
}
