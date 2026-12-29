import { describe, expect, it, vi } from "vitest";
import { listAllModelPages } from "./listAll";

describe("listAllModelPages", () => {
  it("follows nextToken across Amplify list pages", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ slug: "one" }], nextToken: "t2" })
      .mockResolvedValueOnce({ data: [{ slug: "two" }], nextToken: undefined });

    await expect(listAllModelPages(fetchPage)).resolves.toEqual([
      { slug: "one" },
      { slug: "two" },
    ]);
    expect(fetchPage).toHaveBeenNthCalledWith(1, undefined);
    expect(fetchPage).toHaveBeenNthCalledWith(2, "t2");
  });

  it("throws when a page has query errors, even if data is empty", async () => {
    const fetchPage = vi.fn().mockResolvedValue({
      data: [],
      errors: [{ message: "Unauthorized" }],
      nextToken: null,
    });

    await expect(listAllModelPages(fetchPage)).rejects.toThrow("Unauthorized");
    expect(fetchPage).toHaveBeenCalledTimes(1);
  });

  it("does not return earlier pages when a later page fails", async () => {
    const fetchPage = vi
      .fn()
      .mockResolvedValueOnce({ data: [{ slug: "one" }], nextToken: "t2" })
      .mockResolvedValueOnce({
        data: [],
        errors: [{ message: "Timeout" }],
      });

    await expect(listAllModelPages(fetchPage)).rejects.toThrow("Timeout");
  });
});
