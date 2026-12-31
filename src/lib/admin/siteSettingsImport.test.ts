import { expect, it, vi } from "vitest";
import { fetchPublicConfig } from "@/lib/config/fetchPublicConfig";
import { buildSiteImportEntries } from "./siteSettingsImport";

vi.mock("@/lib/config/fetchPublicConfig", () => ({
  fetchPublicConfig: vi.fn(),
}));
const langs = new Set(["en", "zh"]);

it("imports the demo assets without sending a fallback URL or resetting names", async () => {
  const upload = vi.fn(async (file: string) => "images/" + file);
  const entries = await buildSiteImportEntries(
    { name: "", url: "", tagline: "", names: {}, cacheVersion: "3" },
    { logo: "logo.png", logoWhite: "white.png", favicon: "icon.png" },
    langs,
    upload,
  );
  expect(entries).toEqual([
    { key: "cache_version", value: "3" },
    { key: "site.logoUrl", value: "images/logo.png" },
    { key: "site.logoWhiteUrl", value: "images/white.png" },
    { key: "site.faviconUrl", value: "images/icon.png" },
  ]);
  expect(fetchPublicConfig).not.toHaveBeenCalled();
});

it("skips blank and omitted settings and assets", async () => {
  const upload = vi.fn();
  expect(
    await buildSiteImportEntries(undefined, undefined, langs, upload),
  ).toEqual([]);
  expect(
    await buildSiteImportEntries(
      { url: "  ", cacheVersion: " ", names: { en: " ", ja: "無効" } },
      { logo: " " },
      langs,
      upload,
    ),
  ).toEqual([]);
  expect(upload).not.toHaveBeenCalled();
});

it("merges provided names without clearing blank, disabled or absent translations", async () => {
  vi.mocked(fetchPublicConfig).mockResolvedValueOnce({
    "site.names": JSON.stringify({ zh: "原名", ja: "元", ko: "기존" }),
  });
  const entries = await buildSiteImportEntries(
    {
      name: " Shop ",
      url: " https://shop.example/ ",
      tagline: " Hello ",
      names: { en: " Store ", zh: " ", ja: "別" },
    },
    { favicon: " f.png " },
    langs,
    async (f) => f,
  );
  const values = Object.fromEntries(
    entries.map(({ key, value }) => [key, value]),
  );
  expect(values).toEqual({
    "site.name": "Shop",
    "site.url": "https://shop.example",
    "site.tagline": "Hello",
    "site.names": expect.any(String),
    "site.faviconUrl": "f.png",
  });
  expect(JSON.parse(values["site.names"])).toEqual({
    en: "Store",
    zh: "原名",
    ja: "元",
    ko: "기존",
  });
});

it("propagates a failed image lookup instead of saving defaults", async () => {
  await expect(
    buildSiteImportEntries({}, { logo: "missing.png" }, langs, async () => {
      throw new Error("missing");
    }),
  ).rejects.toThrow("missing");
});
