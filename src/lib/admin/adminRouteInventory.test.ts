import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { collectRouteInventory } from "../../../scripts/dev/lib/appRouteInventory.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../../..");

describe("admin route inventory", () => {
  const inventory = collectRouteInventory(ROOT);

  it("has a page.tsx for every sidebar and dashboard admin link", () => {
    expect(inventory.advertisedAdmin.length).toBeGreaterThan(10);
    expect(inventory.missingAdminPages).toEqual([]);
  });

  it("does not route /admin hrefs through next-intl Link (admin UI lang 404)", () => {
    expect(inventory.leaks).toEqual([]);
  });
});
