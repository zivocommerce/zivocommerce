import { afterEach, it, expect, vi } from "vitest";
import { after } from "next/server";
import { scheduledEmail } from "@/lib/jobs/email";
import { recordGen3CapturedPayment } from "./gen3Payments.server";

vi.mock("next/server", () => ({ after: vi.fn() }));
vi.mock("@/lib/jobs/email", () => ({ scheduledEmail: vi.fn() }));
const capture = {
  orderId: "order-1",
  provider: "paypal",
  eventReference: "event",
  paymentReference: "payment",
  amount: "10",
  currency: "USD",
} as const;
function fixture(data: string, error: unknown = null) {
  vi.stubEnv("AMPLIFY_BACKEND_URL", "https://backend.example");
  return {
    rpc: vi.fn().mockResolvedValue({ data, error }),
  } as unknown as Parameters<typeof recordGen3CapturedPayment>[0];
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

it("schedules only this order after payment and isolates mail failure", async () => {
  const client = fixture("APPLIED");
  vi.mocked(scheduledEmail).mockRejectedValue(new Error("SMTP unavailable"));
  const result = await recordGen3CapturedPayment(client, capture);
  expect(result.data).toBe("APPLIED");
  expect(scheduledEmail).not.toHaveBeenCalled();
  const callback = vi.mocked(after).mock.calls[0][0] as () => Promise<void>;
  await expect(callback()).resolves.toBeUndefined();
  expect(scheduledEmail).toHaveBeenCalledWith(client, undefined, "order-1");
});
it.each([
  "REVIEW_AMOUNT_MISMATCH",
  "REVIEW_ORDER_CLOSED",
  "REVIEW_ALREADY_PAID",
])("does not send for %s", async (status) => {
  await recordGen3CapturedPayment(fixture(status), capture);
  expect(after).not.toHaveBeenCalled();
});
it("does not schedule mail on database failure or local Mailpit", async () => {
  await recordGen3CapturedPayment(fixture("APPLIED", {}), capture);
  const local = fixture("APPLIED");
  vi.stubEnv("AMPLIFY_BACKEND_URL", "https://localhost:8443");
  await recordGen3CapturedPayment(local, capture);
  expect(after).not.toHaveBeenCalled();
});
