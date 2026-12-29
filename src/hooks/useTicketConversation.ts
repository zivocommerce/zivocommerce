"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getGen3SupportConversation } from "@/lib/support/gen3Support";
import { isOpenSupportTicket } from "@/lib/support/unreadTickets";

type Conversation = Awaited<ReturnType<typeof getGen3SupportConversation>>;
const POLL_INTERVAL_MS = 10_000;

export function useTicketConversation(
  ticketId: string | undefined,
  owner?: string,
) {
  const [result, setResult] = useState<{
    key: string;
    data: Conversation | null;
  } | null>(null);
  const request = useRef(0);
  const cache = useRef<{ key: string; data: Conversation } | null>(null);
  const key = ticketId ? JSON.stringify([ticketId, owner]) : null;

  const refresh = useCallback(async () => {
    if (!ticketId || !key) return;
    const sequence = ++request.current;
    try {
      const previous = cache.current?.key === key ? cache.current.data : null;
      const data = await getGen3SupportConversation(
        ticketId,
        owner,
        previous ?? undefined,
      );
      if (sequence === request.current && data !== previous) {
        cache.current = { key, data };
        setResult(cache.current);
      }
    } catch (error) {
      if (sequence !== request.current) return;
      console.error("Failed to load ticket conversation:", error);
      setResult((previous) =>
        previous?.key === key ? previous : { key, data: null },
      );
    }
  }, [ticketId, key, owner]);

  useEffect(() => {
    if (!key) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    void refresh();

    document.addEventListener("visibilitychange", onVisible);
    return () => {
      request.current += 1;
      cache.current = null;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [key, refresh]);

  const conversation = key && result?.key === key ? result : null;
  const shouldPoll = conversation?.data?.ticket
    ? isOpenSupportTicket(conversation.data.ticket)
    : false;
  useEffect(() => {
    if (!shouldPoll) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, POLL_INTERVAL_MS);
    return () => window.clearInterval(interval);
  }, [shouldPoll, refresh]);

  return {
    ticket: conversation?.data?.ticket ?? null,
    messages: conversation?.data?.messages ?? [],
    loading: Boolean(key && !conversation),
    refresh,
  };
}
