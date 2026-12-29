"use client";

import { useEffect, useState } from "react";
import {
  countGen3UnreadNotifications,
  CUSTOMER_NOTIFICATION_READ,
} from "@/lib/notification/gen3CustomerNotifications";

const POLL_INTERVAL_MS = 15_000;

export function useUnreadNotifications(ownerId: string | null) {
  const [result, setResult] = useState<{
    ownerId: string;
    count: number;
  } | null>(null);

  useEffect(() => {
    if (!ownerId) return;
    let active = true;
    let sequence = 0;
    const refresh = async () => {
      const request = ++sequence;
      try {
        const count = await countGen3UnreadNotifications(ownerId);
        if (active && request === sequence) setResult({ ownerId, count });
      } catch (error) {
        if (active)
          console.error("Failed to load unread notifications:", error);
      }
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };

    void refresh();
    const interval = window.setInterval(onVisible, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", refresh);
    window.addEventListener(CUSTOMER_NOTIFICATION_READ, refresh);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", refresh);
      window.removeEventListener(CUSTOMER_NOTIFICATION_READ, refresh);
    };
  }, [ownerId]);

  return {
    unreadCount: result && result.ownerId === ownerId ? result.count : 0,
  };
}
