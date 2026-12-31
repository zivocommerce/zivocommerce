import { afterEach, expect, it, vi } from "vitest";
import type { JobClient } from "./client";
import { runStats } from "./stats";
import { scheduleStats } from "./schedule";
import { prepareMailer, runEmail } from "./email";

afterEach(() => vi.useRealTimers());

it("runs at 00:10 UTC even across store DST changes", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-03-08T00:09:59Z"));
  const run = vi.fn().mockResolvedValue(undefined);
  const stop = scheduleStats(run);
  expect(run).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1000);
  expect(run).toHaveBeenCalledWith(new Date("2026-03-08T00:10:00Z"));
  await vi.advanceTimersByTimeAsync(24 * 3600000);
  expect(run).toHaveBeenLastCalledWith(new Date("2026-03-09T00:10:00Z"));
  stop();
  await vi.advanceTimersByTimeAsync(86400000);
  expect(run).toHaveBeenCalledTimes(2);
});
it("uses yesterday in the store zone and preserves old stats on empty reads", async () => {
  const rpc = vi.fn().mockResolvedValue({ data: [] });
  const client = { rpc } as unknown as JobClient;
  const now = new Date("2026-12-16T16:10:00Z");
  expect(await runStats(client, "Asia/Shanghai", now)).toMatchObject({
    date: "2026-12-16",
    eventCount: 0,
  });
  expect(rpc).toHaveBeenCalledExactlyOnceWith("job_visitor_page", {
    day_start: "2026-12-15T16:00:00.000Z",
    day_end: "2026-12-16T16:00:00.000Z",
    after_id: null,
    after_time: null,
  });
  await expect(
    runStats(client, "Asia/Shanghai", now, "2026-12-17"),
  ).rejects.toThrow();
});
it("never publishes a partial page set", async () => {
  const rpc = vi
    .fn()
    .mockResolvedValueOnce({
      data: Array(500).fill({
        id: "a",
        occurredAt: "2026-01-01T12:00:00.000001Z",
      }),
    })
    .mockResolvedValueOnce({ error: true });
  await expect(
    runStats(
      { rpc } as unknown as JobClient,
      "UTC",
      new Date("2026-01-02T00:10:00Z"),
    ),
  ).rejects.toThrow();
  expect(rpc.mock.calls[1][1].after_time).toBe("2026-01-01T12:00:00.000001Z");
  expect(rpc).toHaveBeenCalledTimes(2);
});

function emailFixture() {
  const verify = vi.fn().mockResolvedValue(true);
  const sendMail = vi.fn().mockResolvedValue({ messageId: "ok" });
  const mailer = {
    config: {},
    address: "shop@example.test",
    siteUrl: "https://example.test",
    transporter: { verify, sendMail },
  } as unknown as Parameters<typeof runEmail>[1];
  const update = vi.fn(() => ({ eq: async () => ({}) }));
  const insert = vi.fn().mockResolvedValue({});
  const rpc = vi.fn(async () => ({
    data: {
      id: crypto.randomUUID(),
      status: "SHIPPED",
      orderId: "order",
      email: "user@example.test",
    },
  }));
  const client = {
    rpc,
    from: () => ({ update, insert }),
  } as unknown as JobClient;
  return { client, mailer, verify, sendMail, rpc, update, insert };
}
it("checks transport before claiming, and caps each batch at ten", async () => {
  const { client, mailer, verify, rpc, sendMail } = emailFixture();
  verify.mockRejectedValueOnce(new Error("offline"));
  await expect(runEmail(client, mailer)).rejects.toThrow();
  expect(rpc).not.toHaveBeenCalled();
  expect(await runEmail(client, mailer)).toEqual({ status: "sent", sent: 10 });
  expect(sendMail).toHaveBeenCalledTimes(10);
});
it("does not resend ambiguous deliveries or mark them failed", async () => {
  const { client, mailer, sendMail, update, rpc } = emailFixture();
  sendMail.mockRejectedValueOnce(new Error("timeout"));
  expect(await runEmail(client, mailer)).toEqual({
    status: "unconfirmed",
    sent: 0,
  });
  expect(update).not.toHaveBeenCalled();
  expect(rpc).toHaveBeenCalledTimes(1);
});
it("records an explicit SMTP rejection", async () => {
  const { client, mailer, sendMail, update } = emailFixture();
  sendMail.mockRejectedValueOnce({ responseCode: 550 });
  expect((await runEmail(client, mailer)).status).toBe("failed");
  expect(update).toHaveBeenCalledWith({ status: "FAILED" });
});
it("loads the store name for local order mail", async () => {
  const rpc = vi.fn().mockResolvedValue({
    data: {
      "site.name": "Zivo Devices",
      "site.url": "https://shop.example",
      "site.tagline": "Sample",
    },
  });
  const mailer = await prepareMailer({ rpc } as unknown as JobClient, {
    localPort: 8025,
    siteUrl: "http://localhost:3000",
  });
  expect(rpc).toHaveBeenCalledWith("read_storefront_config", {
    requested_keys: ["site.name", "site.names", "site.url", "site.tagline"],
  });
  expect(mailer?.config["site.name"]).toBe("Zivo Devices");
  expect(mailer?.siteUrl).toBe("http://localhost:3000");
});

it("keeps sending after a bad recipient while counting every claim", async () => {
  const { client, mailer, rpc, insert, sendMail } = emailFixture();
  const job = (email: string) => ({
    data: {
      id: crypto.randomUUID(),
      status: "SHIPPED",
      orderId: "order",
      email,
    },
  });
  rpc
    .mockResolvedValueOnce(job("bad"))
    .mockResolvedValueOnce(job(" user@example.test "));
  expect(await runEmail(client, mailer, 2)).toEqual({
    status: "skipped",
    sent: 1,
  });
  expect(rpc).toHaveBeenCalledTimes(2);
  expect(insert).toHaveBeenCalledTimes(1);
  expect(insert).toHaveBeenCalledWith(
    expect.objectContaining({ to_address: "user@example.test" }),
  );
  expect(sendMail).toHaveBeenCalledWith(
    expect.objectContaining({ to: { address: "user@example.test", name: "" } }),
  );
});

it("sends and archives the claimed order lines with their original prices", async () => {
  const { client, mailer, rpc, insert, sendMail } = emailFixture();
  const claim = {
    id: crypto.randomUUID(),
    orderId: "order",
    status: "PROCESSING",
    email: "test@example.test",
    language: "en",
    currency: "USD",
    items: [
      {
        name: { en: "Cable & adapter", zh: "转接线" },
        quantity: 2,
        unitPrice: 12.5,
        subtotal: 25,
      },
    ],
  };
  rpc.mockResolvedValueOnce({ data: claim });
  await runEmail(client, mailer, 1);
  const { html, text } = sendMail.mock.calls[0][0];
  expect(html).toContain("<th>Unit price</th>");
  expect(html).toMatch(
    /<td>Cable &amp; adapter<\/td><td>2<\/td><td>USD\s12\.50<\/td><td>USD\s25\.00<\/td>/,
  );
  expect(text).toMatch(/Cable & adapter 2 USD\s12\.50 USD\s25\.00/);
  expect(insert.mock.calls[0][0].body_html).toBe(html);
});

it("limits payment delivery to the requested order even with a backlog", async () => {
  const { client, mailer, rpc, sendMail } = emailFixture();
  await runEmail(client, mailer, 1, { stage: "queue" }, "order");
  expect(rpc).toHaveBeenCalledExactlyOnceWith("claim_gen3_payment_email", {
    target_order: "order",
  });
  expect(sendMail).toHaveBeenCalledTimes(1);
});
