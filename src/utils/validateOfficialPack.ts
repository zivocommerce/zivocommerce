import { siteConfig } from "@/config/site.config";

export const OFFICIAL_PACK_FILENAME = "official-pack.json";
export const OFFICIAL_PACK_SCHEMA_VERSION = 1;

/** Pack ids match websiteData/official/<theme>/ folder names. */
export const OFFICIAL_PACK_IDS = [
  "site-settings",
  "seo-pages",
  "brandCategories",
  "categories",
  "tags",
  "brandsData",
  "menus",
  "productData",
  "shipping-templates",
  "promotions",
  "blogCategories",
  "blogPosts",
  "carousel",
  "layout",
] as const;

export type OfficialPackId = (typeof OFFICIAL_PACK_IDS)[number];

export type OfficialPackManifest = {
  schemaVersion: number;
  pack: OfficialPackId;
  /** Must match `siteConfig.officialImportTheme` for this storefront. */
  theme: string;
};

export type OfficialPackValidationError =
  | { code: "missingPackId" }
  | { code: "invalidPackId" }
  | { code: "wrongPack"; expected: string; actual: string }
  | { code: "wrongTheme"; expected: string; actual: string };

export type OfficialPackValidationResult =
  | { ok: true; manifest: OfficialPackManifest }
  | { ok: false; error: OfficialPackValidationError };

export function isOfficialPackSidecarFile(file: File): boolean {
  return file.name === OFFICIAL_PACK_FILENAME;
}

export function isOfficialPackFolderName(name: string): boolean {
  return (OFFICIAL_PACK_IDS as readonly string[]).includes(name);
}

function isOfficialPackId(value: unknown): value is OfficialPackId {
  return typeof value === "string" && isOfficialPackFolderName(value);
}

function isOfficialPackTheme(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function expectedPackList(
  expectedPack: OfficialPackId | readonly OfficialPackId[],
): readonly OfficialPackId[] {
  return typeof expectedPack === "string" ? [expectedPack] : expectedPack;
}

/** Parse `official-pack.json` body. Does not check expected pack/theme. */
export function parseOfficialPackManifest(
  raw: unknown,
): OfficialPackManifest | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== OFFICIAL_PACK_SCHEMA_VERSION) return null;
  if (!isOfficialPackId(obj.pack)) return null;
  if (!isOfficialPackTheme(obj.theme)) return null;
  return {
    schemaVersion: OFFICIAL_PACK_SCHEMA_VERSION,
    pack: obj.pack,
    theme: obj.theme.trim(),
  };
}

/** Find and validate official-pack.json against the current import step + site theme. */
export async function validateOfficialPack(
  files: FileList | File[],
  expectedPack: OfficialPackId | readonly OfficialPackId[],
): Promise<OfficialPackValidationResult> {
  const list = Array.from(files);
  const sidecar = list.find(isOfficialPackSidecarFile);
  if (!sidecar) {
    return { ok: false, error: { code: "missingPackId" } };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(await sidecar.text());
  } catch {
    return { ok: false, error: { code: "invalidPackId" } };
  }

  const manifest = parseOfficialPackManifest(parsed);
  if (!manifest) {
    return { ok: false, error: { code: "invalidPackId" } };
  }

  const expectedPacks = expectedPackList(expectedPack);
  if (!expectedPacks.includes(manifest.pack)) {
    return {
      ok: false,
      error: {
        code: "wrongPack",
        expected: expectedPacks.join(", "),
        actual: manifest.pack,
      },
    };
  }

  const expectedTheme = siteConfig.officialImportTheme;
  if (manifest.theme !== expectedTheme) {
    return {
      ok: false,
      error: {
        code: "wrongTheme",
        expected: expectedTheme,
        actual: manifest.theme,
      },
    };
  }

  return { ok: true, manifest };
}

type TranslateFn = {
  (key: string, values?: Record<string, string>): string;
};

/** Map validation error to admin.system.import.validation.* message. */
export function formatOfficialPackValidationMessage(
  t: TranslateFn,
  error: OfficialPackValidationError,
): string {
  switch (error.code) {
    case "missingPackId":
      return t("system.import.validation.missingPackId");
    case "invalidPackId":
      return t("system.import.validation.invalidPackId");
    case "wrongPack":
      return t("system.import.validation.wrongPack", {
        expected: error.expected,
        actual: error.actual,
      });
    case "wrongTheme":
      return t("system.import.validation.wrongTheme", {
        expected: error.expected,
        actual: error.actual,
      });
    default:
      return t("system.import.validation.invalidPackId");
  }
}
