import { describe, expect, it } from "vitest";
import { siteConfig } from "@/config/site.config";
import {
  parseOfficialPackManifest,
  validateOfficialPack,
} from "./validateOfficialPack";

function sidecarFile(pack: string, theme = siteConfig.officialImportTheme) {
  return new File(
    [
      JSON.stringify({
        schemaVersion: 1,
        pack,
        theme,
      }),
    ],
    "official-pack.json",
    { type: "application/json" },
  );
}

describe("parseOfficialPackManifest", () => {
  it("accepts the layout pack id", () => {
    expect(
      parseOfficialPackManifest({
        schemaVersion: 1,
        pack: "layout",
        theme: "zivo",
      })?.pack,
    ).toBe("layout");
    expect(
      parseOfficialPackManifest({
        schemaVersion: 1,
        pack: "blocks",
        theme: "zivo",
      }),
    ).toBeNull();
  });
});

describe("validateOfficialPack", () => {
  it("lets the layout step accept the layout pack", async () => {
    const result = await validateOfficialPack(
      [sidecarFile("layout")],
      "layout",
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.manifest.pack).toBe("layout");
  });

  it("rejects a carousel folder on the layout step", async () => {
    const result = await validateOfficialPack(
      [sidecarFile("carousel")],
      "layout",
    );
    expect(result).toEqual({
      ok: false,
      error: {
        code: "wrongPack",
        expected: "layout",
        actual: "carousel",
      },
    });
  });
});
