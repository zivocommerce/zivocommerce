import { describe, expect, it } from "vitest";
import { buildArdManifest } from "./ardManifest";

const URN = /^urn:air:[a-zA-Z0-9.-]+(:[a-zA-Z0-9._-]+)+$/;

describe("buildArdManifest", () => {
  it("points one entry at the public llms.txt guide", () => {
    const manifest = buildArdManifest({
      name: "Northwind Shop",
      url: "https://shop.example/",
    });

    expect(manifest.entries).toHaveLength(1);
    const entry = manifest.entries[0];
    expect(entry.identifier).toBe("urn:air:shop.example:guide:public-pages");
    expect(entry.identifier).toMatch(URN);
    expect(entry.identifier).not.toContain("doc:llms-txt");
    expect(entry.displayName).toBe("Northwind Shop public pages");
    expect(entry.displayName).not.toContain("storefront guide");
    expect(entry.description).toBe(
      "Public catalog, policy, and language pages published by Northwind Shop.",
    );
    expect(entry.type).toBe("application/llms.txt");
    expect(entry.url).toBe("https://shop.example/llms.txt");
    expect(entry).not.toHaveProperty("data");
    expect(entry.representativeQueries).toEqual([
      "Which products does Northwind Shop list?",
      "Where can I read shipping and returns information?",
      "What languages are available on this site?",
      "How can a shopper reach customer support?",
    ]);
    expect(entry.representativeQueries).not.toContain(
      "What does Northwind Shop sell?",
    );
    expect(entry.representativeQueries).not.toContain(
      "Where are the shipping and returns policies?",
    );
  });

  it("publishes an empty catalog when the site URL has no host", () => {
    expect(
      buildArdManifest({ name: "Northwind Shop", url: "not a url" }),
    ).toEqual({
      entries: [],
    });
  });
});
