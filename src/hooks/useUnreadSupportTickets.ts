"use client";

import { useEffect, useState } from "react";
import { listGen3SupportTickets } from "@/lib/support/gen3Support";
import { countUnreadSupportTickets } from "@/lib/support/unreadTickets";

export function useUnreadSupportTickets(ownerId: string | null) {
  const [result, setResult] = useState<{ owner: string; count: number } | null>(
    null,
  );
  useEffect(() => {
    if (!ownerId) return;
    let active = true;
    let request = 0;
    async function refresh() {
      if (!ownerId) return;
      const sequence = ++request;
      try {
        const tickets = await listGen3SupportTickets(ownerId);
        if (active && sequence === request)
          setResult({
            owner: ownerId,
            count: countUnreadSupportTickets(tickets),
          });
      } catch (error) {
        if (active) console.error("Cannot read unread tickets:", error);
      }
    }
    function onVisible() {
      if (document.visibilityState === "visible") void refresh();
    }
    void refresh();
    window.addEventListener("zivo-case-updated", refresh);
    document.addEventListener("visibilitychange", onVisible);

    function onStorage(event: StorageEvent) {
      if (!event.key || event.key.startsWith("zivo-case-viewed-"))
        void refresh();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("zivo-case-viewed", refresh);
    return () => {
      active = false;
      window.removeEventListener("zivo-case-updated", refresh);
      document.removeEventListener("visibilitychange", onVisible);

      window.removeEventListener("storage", onStorage);
      window.removeEventListener("zivo-case-viewed", refresh);
    };
  }, [ownerId]);
  return { unreadCount: result && result.owner === ownerId ? result.count : 0 };
}
