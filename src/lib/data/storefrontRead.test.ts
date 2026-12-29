import { describe, expect, it, vi } from "vitest";
import { storefrontList } from "./storefrontRead";

describe("storefrontList", () => {
  it("returns the loaded rows", async () => {
    await expect(storefrontList("unused", async () => ["a"])).resolves.toEqual([
      "a",
    ]);
  });

  it("returns an empty list after a read failure", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      storefrontList("list failed", async () => {
        throw new Error("backend down");
      }),
    ).resolves.toEqual([]);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("does not swallow the prerender dynamic-usage signal", async () => {
    const signal = Object.assign(new Error("dynamic"), {
      digest: "DYNAMIC_SERVER_USAGE",
    });
    await expect(
      storefrontList("list failed", async () => {
        throw signal;
      }),
    ).rejects.toBe(signal);
  });
});
