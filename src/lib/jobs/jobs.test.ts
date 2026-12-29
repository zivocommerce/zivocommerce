import { afterEach, expect, it, vi } from "vitest";
import { localBackend } from "./client";
import { runExpiration } from "./expiration";
import { jobIntervalsMs, schedule } from "./schedule";

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it("refuses remote endpoints for local jobs", () => {
  for (const url of [
    "https://store.example",
    "http://localhost.example",
    "http://localhost@store.example",
  ])
    expect(() => localBackend(url)).toThrow();
});
it("waits ten minutes between scheduled runs", async () => {
  vi.useFakeTimers();
  for (const [name, intervalMs] of Object.entries(jobIntervalsMs)) {
    const run = vi.fn().mockResolvedValue(undefined);
    const stop = schedule({ name, intervalMs, run });
    await vi.advanceTimersByTimeAsync(599_999);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(2);
    stop();
  }
});
it("starts immediately, skips overlaps, recovers and stops", async () => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  let finish!: () => void;
  const run = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    )
    .mockRejectedValueOnce(new Error())
    .mockResolvedValue(undefined);
  const stop = schedule({ name: "test", intervalMs: 60000, run });
  expect(run).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(60000);
  expect(run).toHaveBeenCalledTimes(1);
  finish();
  await vi.advanceTimersByTimeAsync(120000);
  expect(run).toHaveBeenCalledTimes(3);
  stop();
  await vi.advanceTimersByTimeAsync(60000);
  expect(run).toHaveBeenCalledTimes(3);
});
it("continues past failures and reports a bounded backlog", async () => {
  const info = vi.spyOn(console, "info").mockImplementation(() => {});
  const query = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    lte: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn().mockResolvedValue({
      data: Array.from({ length: 101 }, (_, id) => ({ id })),
    }),
  };
  const rpc = vi
    .fn()
    .mockResolvedValueOnce({ error: true })
    .mockResolvedValueOnce({ data: false })
    .mockResolvedValue({ data: true });
  await expect(
    runExpiration({ from: () => query, rpc } as unknown as Parameters<
      typeof runExpiration
    >[0]),
  ).rejects.toThrow("partially failed");
  expect(query.limit).toHaveBeenCalledWith(101);
  expect(rpc).toHaveBeenCalledTimes(100);
  expect(JSON.parse(info.mock.calls[0][0])).toMatchObject({
    expired: 98,
    failed: 1,
    hasMore: true,
  });
});
