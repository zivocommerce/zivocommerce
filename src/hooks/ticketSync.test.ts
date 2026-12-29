// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { getGen3BrowserClient } from "@/lib/auth/gen3BrowserClient";
import { useTicketConversation } from "./useTicketConversation";
import { useUnreadSupportTickets } from "./useUnreadSupportTickets";

vi.mock("@/lib/auth/gen3BrowserClient", () => ({
  getGen3BrowserClient: vi.fn(),
}));

it("polls open tickets incrementally and refreshes badges only on events", async () => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const container = document.createElement("div");
  const root = createRoot(container);
  let ticket = { id: "t", owner: "u", status: "OPEN", lastMessageAt: "a" };
  const rows = [{ id: "1", createdAt: "a" }];
  const gte = vi.fn().mockReturnThis();
  const detail = vi.fn(() => ({ data: ticket }));
  const messages = vi.fn(() => ({ data: [...rows] }));
  const list = vi.fn(() => ({ data: [] }));
  vi.mocked(getGen3BrowserClient).mockReturnValue({
    from(table: string) {
      return {
        select() {
          return this;
        },
        eq() {
          return this;
        },
        order() {
          return this;
        },
        range() {
          return this;
        },
        gte,
        maybeSingle() {
          return { overrideTypes: detail };
        },
        overrideTypes: table === "support_tickets" ? list : messages,
      };
    },
  } as unknown as ReturnType<typeof getGen3BrowserClient>);
  function View() {
    useUnreadSupportTickets("u");
    return useTicketConversation("t", "u")
      .messages.map((m) => m.id)
      .join(",");
  }
  const tick = (ms: number) =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });
  try {
    await act(async () => root.render(createElement(View)));
    expect(container.textContent).toBe("1");
    await tick(9999);
    expect(detail).toHaveBeenCalledTimes(1);
    await tick(1);
    expect(detail).toHaveBeenCalledTimes(2);
    expect(messages).toHaveBeenCalledTimes(1);
    ticket = { ...ticket, lastMessageAt: "b" };
    rows.push({ id: "2", createdAt: "b" });
    await tick(10000);
    expect(gte).toHaveBeenCalledWith("created_at", "a");
    expect(container.textContent).toBe("1,2");
    ticket = { ...ticket, status: "CLOSED" };
    await tick(10000);
    await tick(30000);
    expect(detail).toHaveBeenCalledTimes(4);
    expect(messages).toHaveBeenCalledTimes(2);
    expect(list).toHaveBeenCalledTimes(1);
    await act(async () => {
      window.dispatchEvent(new Event("zivo-case-updated"));
    });
    expect(list).toHaveBeenCalledTimes(2);
    ticket = { ...ticket, status: "OPEN" };
    await act(async () => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await tick(10000);
    expect(detail).toHaveBeenCalledTimes(6);
  } finally {
    await act(async () => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
  }
});
