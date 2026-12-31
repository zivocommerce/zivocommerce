import { afterEach, expect, it, vi } from "vitest";
import type { JobClient } from "./client";
import { runOrders } from "./orders";
import { deliverPendingEmail } from "./email";
import { runExpiration } from "./expiration";
import { createGen3SmtpTransport } from "@/lib/email/gen3Smtp.server";

vi.mock("./expiration", () => ({ runExpiration: vi.fn() }));
vi.mock("@/lib/email/gen3Smtp.server", async (original) => ({
  ...(await original<typeof import("@/lib/email/gen3Smtp.server")>()),
  createGen3SmtpTransport: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

function fixture() {
  const rpc = vi.fn();
  const client = { rpc } as unknown as JobClient;
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "info").mockImplementation(() => {});
  return { client, rpc, error };
}

it("expires orders first and skips mail setup entirely for an empty queue", async () => {
  const { client, rpc, error } = fixture();
  rpc.mockResolvedValueOnce({ data: false });
  const localOptions = vi.fn();
  await runOrders(client, localOptions);
  expect(runExpiration).toHaveBeenCalledBefore(rpc);
  expect(rpc).toHaveBeenCalledExactlyOnceWith("has_pending_gen3_order_email");
  expect(localOptions).not.toHaveBeenCalled();
  expect(createGen3SmtpTransport).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();
});

it("leaves pending rows untouched when SMTP is absent", async () => {
  const { client, rpc, error } = fixture();
  rpc.mockResolvedValueOnce({ data: true }).mockResolvedValueOnce({ data: {} });
  await runOrders(client);
  expect(rpc.mock.calls).toEqual([
    ["has_pending_gen3_order_email"],
    ["get_gen3_smtp_config"],
  ]);
  expect(createGen3SmtpTransport).not.toHaveBeenCalled();
  expect(error).not.toHaveBeenCalled();
});

it("reports failed SMTP verification without claiming or retrying expiration", async () => {
  const { client, rpc, error } = fixture();
  rpc.mockResolvedValueOnce({ data: true }).mockResolvedValueOnce({
    data: {
      "email.smtpHost": "smtp.example.org",
      "email.smtpUsername": "orders@example.org",
      "site.url": "https://example.org",
    },
  });
  vi.stubEnv("SMTP_PASSWORD", "fixture");
  const verify = vi.fn().mockRejectedValue(new Error("sensitive detail"));
  vi.mocked(createGen3SmtpTransport).mockResolvedValue({
    verify,
  } as unknown as Awaited<ReturnType<typeof createGen3SmtpTransport>>);
  await expect(runOrders(client)).resolves.toBeUndefined();
  expect(runExpiration).toHaveBeenCalledTimes(1);
  expect(runExpiration).toHaveBeenCalledBefore(verify);
  expect(rpc).toHaveBeenCalledTimes(2);
  expect(error).toHaveBeenCalledWith(
    expect.stringContaining("ORDER_MAIL_FAILURE"),
  );
  expect(JSON.stringify(error.mock.calls)).toContain("smtp-verify");
  expect(JSON.stringify(error.mock.calls)).not.toContain("sensitive detail");
});

it("preserves the expiration error even if the mail check also fails", async () => {
  const { client, rpc, error } = fixture();
  vi.mocked(runExpiration).mockRejectedValueOnce(
    new Error("expiration failure"),
  );
  rpc.mockResolvedValueOnce({ error: true });
  await expect(runOrders(client)).rejects.toThrow("expiration failure");
  expect(error).toHaveBeenCalledOnce();
});

it("does not treat a failed queue check as an empty queue", async () => {
  const { client, rpc } = fixture();
  rpc.mockResolvedValueOnce({ error: true });
  await expect(deliverPendingEmail(client)).rejects.toThrow(
    "queue unavailable",
  );
});

it("keeps completed expiration successful after an ambiguous SMTP send", async () => {
  const { client, rpc, error } = fixture();
  const insert = vi.fn().mockResolvedValue({});
  const update = vi.fn();
  Object.assign(client, { from: () => ({ insert, update }) });
  rpc
    .mockResolvedValueOnce({ data: true })
    .mockResolvedValueOnce({
      data: {
        "email.smtpHost": "smtp.example.org",
        "email.smtpUsername": "orders@example.org",
        "site.url": "https://example.org",
      },
    })
    .mockResolvedValueOnce({
      data: {
        id: "notification",
        orderId: "order",
        status: "SHIPPED",
        email: "guest@example.org",
      },
    });
  vi.stubEnv("SMTP_PASSWORD", "fixture");
  const sendMail = vi.fn().mockRejectedValue(new Error("socket timeout"));
  vi.mocked(createGen3SmtpTransport).mockResolvedValue({
    verify: vi.fn().mockResolvedValue(true),
    sendMail,
  } as unknown as Awaited<ReturnType<typeof createGen3SmtpTransport>>);
  await expect(runOrders(client)).resolves.toBeUndefined();
  expect(runExpiration).toHaveBeenCalledTimes(1);
  expect(runExpiration).toHaveBeenCalledBefore(sendMail);
  expect(insert).toHaveBeenCalledBefore(sendMail);
  expect(sendMail).toHaveBeenCalledTimes(1);
  expect(update).not.toHaveBeenCalled();
  expect(error).toHaveBeenCalledWith(
    expect.stringContaining("ORDER_MAIL_FAILURE"),
  );
});

it("reports the outbox failure without exposing the recipient or sending", async () => {
  const { client, rpc, error } = fixture();
  rpc
    .mockResolvedValueOnce({ data: true })
    .mockResolvedValueOnce({
      data: {
        "email.smtpHost": "smtp.example.org",
        "email.smtpUsername": "orders@example.org",
        "site.url": "https://example.org",
      },
    })
    .mockResolvedValueOnce({
      data: {
        id: "notification",
        orderId: "order",
        status: "SHIPPED",
        email: "guest@example.org",
      },
    });
  vi.stubEnv("SMTP_PASSWORD", "fixture");
  const insert = vi.fn().mockResolvedValue({
    status: 403,
    error: { code: "42501", message: "guest@example.org" },
  });
  Object.assign(client, { from: () => ({ insert }) });
  const sendMail = vi.fn();
  vi.mocked(createGen3SmtpTransport).mockResolvedValue({
    verify: vi.fn().mockResolvedValue(true),
    sendMail,
  } as unknown as Awaited<ReturnType<typeof createGen3SmtpTransport>>);
  await runOrders(client);
  expect(sendMail).not.toHaveBeenCalled();
  expect(error).toHaveBeenCalledOnce();
  const log = error.mock.calls[0][0];
  expect(log).toContain("outbox-insert");
  expect(log).toContain("42501");
  expect(log).toContain("403");
  expect(log).not.toContain("guest@example.org");
});
