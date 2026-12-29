import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const mock = vi.hoisted(() => ({
  createClient: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
}));
vi.mock("@aws-amplifygen3/backend-client-js", () => ({
  createClientFromEnv: mock.createClient,
}));

function request(token?: string) {
  return new Request("https://shop.example/api/gen3/jobs/expire-orders", {
    method: "POST",
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

describe("Gen 3 unpaid order expiry job", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("GEN3_EXPIRE_ORDERS_JOB_SECRET", "scheduler-fixture");
    mock.createClient.mockReturnValue({ from: mock.from, rpc: mock.rpc });
  });
  afterEach(() => vi.unstubAllEnvs());

  it("rejects unauthorized requests before opening a backend client", async () => {
    expect((await POST(request("incorrect"))).status).toBe(401);
    expect(mock.createClient).not.toHaveBeenCalled();
  });

  it("expires one bounded batch and returns a backlog indicator", async () => {
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      lte: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({
        data: Array.from({ length: 26 }, (_, i) => ({ id: `order-${i}` })),
        error: null,
      }),
    };
    mock.from.mockReturnValue(query);
    mock.rpc.mockResolvedValue({ data: true, error: null });
    const result = await POST(request("scheduler-fixture"));
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual({
      expired: 25,
      failed: 0,
      hasMore: true,
    });
    expect(query.eq).toHaveBeenCalledWith("status", "PENDING_PAYMENT");
    expect(query.limit).toHaveBeenCalledWith(26);
    expect(mock.rpc).toHaveBeenCalledTimes(25);
    expect(mock.rpc).toHaveBeenCalledWith("expire_pending_order", {
      target_id: "order-0",
    });
  });
});
