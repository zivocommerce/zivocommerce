import { describe, expect, it, vi } from "vitest";
import { assertAdminApiAccess } from "./assertAdminApiAccess";
import { readGen3AdminAccess } from "./gen3AdminAccess.server";
vi.mock("next/headers", () => ({ cookies: async () => ({}) }));
vi.mock("./gen3AdminAccess.server", () => ({ readGen3AdminAccess: vi.fn() }));
describe("Gen 3 admin API access", () => {
  it.each([
    ["signed-out", 401],
    ["denied", 403],
  ] as const)("rejects %s", async (access, status) => {
    vi.mocked(readGen3AdminAccess).mockResolvedValueOnce(access);
    await expect(assertAdminApiAccess()).rejects.toMatchObject({ status });
  });
  it("allows administrators", async () => {
    vi.mocked(readGen3AdminAccess).mockResolvedValueOnce("admin");
    await expect(assertAdminApiAccess()).resolves.toBeUndefined();
  });
});
