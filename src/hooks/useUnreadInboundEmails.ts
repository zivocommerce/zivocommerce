"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { countGen3UnreadInbox } from "@/lib/admin/gen3AdminMailbox";

const UNREAD_COUNT_EVENT = "inbound-email-count";
const INBOUND_EMAIL_READ_EVENT = "inbound-email-read";

/** Tell every inbox badge to drop this many unread messages immediately. */
export function notifyInboundEmailsRead(marked = 1) {
  if (marked <= 0 || typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(INBOUND_EMAIL_READ_EVENT, { detail: marked }),
  );
}

export function useUnreadInboundEmails() {
  const [count, setCount] = useState(0);
  const requestGeneration = useRef(0);

  const refresh = useCallback(async () => {
    const generation = requestGeneration.current;
    try {
      const unread = await countGen3UnreadInbox();
      if (generation === requestGeneration.current) {
        window.dispatchEvent(
          new CustomEvent(UNREAD_COUNT_EVENT, { detail: unread }),
        );
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    const onCount = (event: Event) => {
      if (event instanceof CustomEvent) setCount(event.detail);
    };
    window.addEventListener(UNREAD_COUNT_EVENT, onCount);
    void refresh();
    const onRead = (event: Event) => {
      const marked =
        event instanceof CustomEvent && typeof event.detail === "number"
          ? event.detail
          : 1;
      requestGeneration.current += 1;
      if (marked > 1) {
        void refresh();
        return;
      }
      setCount((total) => Math.max(0, total - marked));
    };
    window.addEventListener(INBOUND_EMAIL_READ_EVENT, onRead);
    return () => {
      requestGeneration.current += 1;
      window.removeEventListener(UNREAD_COUNT_EVENT, onCount);
      window.removeEventListener(INBOUND_EMAIL_READ_EVENT, onRead);
    };
  }, [refresh]);

  return { count, countLabel: String(count), refresh };
}
