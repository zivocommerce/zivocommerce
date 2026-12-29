import { officialShippingPackSelectionCount } from "@/lib/admin/parseOfficialShippingPack";
import { parseMenuPack } from "@/lib/navigation/menuPack";

export type OfficialImportSelectionKind =
  | "singlePack"
  | "jsonArray"
  | "seoPages"
  | "menus"
  | "brandFolders"
  | "productFolders"
  | "blogPostFolders";

function normalizePath(path: string): string {
  return path.replace(/\\/g, "/");
}

function listFiles(files: FileList | File[]): File[] {
  return Array.from(files);
}

function findDataJson(files: File[]): File | undefined {
  return files.find((file) => file.name === "data.json");
}

/** One pack folder with a root data.json (site-settings, etc.). */
export function countSinglePack(files: FileList | File[]): number {
  return findDataJson(listFiles(files)) ? 1 : 0;
}

/** Array inside data.json. Shipping packs count templates plus pickup points. */
export async function countJsonArrayItems(
  files: FileList | File[],
): Promise<number> {
  const jsonFile = findDataJson(listFiles(files));
  if (!jsonFile) return 0;
  try {
    const data: unknown = JSON.parse(await jsonFile.text());
    if (
      data &&
      typeof data === "object" &&
      !Array.isArray(data) &&
      Array.isArray((data as { templates?: unknown }).templates)
    ) {
      return officialShippingPackSelectionCount(data);
    }
    if (Array.isArray(data)) return data.length;
    return 0;
  } catch {
    return 0;
  }
}

/** Count page keys under pages.*. */
export async function countSeoPageEntries(
  files: FileList | File[],
): Promise<number> {
  const jsonFile = findDataJson(listFiles(files));
  if (!jsonFile) return 0;
  try {
    const data = JSON.parse(await jsonFile.text()) as {
      pages?: Record<string, unknown>;
    };
    const pages = data.pages;
    if (!pages || typeof pages !== "object" || Array.isArray(pages)) return 0;
    return Object.keys(pages).length;
  } catch {
    return 0;
  }
}

/** Languages with a non-empty header menu in menus/data.json. */
export async function countMenuLanguages(
  files: FileList | File[],
): Promise<number> {
  const jsonFile = findDataJson(listFiles(files));
  if (!jsonFile) return 0;
  try {
    const parsed = parseMenuPack(JSON.parse(await jsonFile.text()));
    return parsed.ok ? parsed.languages.length : 0;
  } catch {
    return 0;
  }
}

/** brandsData/<slug>/data.json */
export function countBrandFolders(files: FileList | File[]): number {
  const slugs = new Set<string>();
  for (const file of listFiles(files)) {
    const parts = normalizePath(file.webkitRelativePath).split("/");
    if (parts.length < 3) continue;
    const slug = parts[1];
    if (!slug || slug.startsWith(".")) continue;
    if (file.name === "data.json") slugs.add(slug);
  }
  return slugs.size;
}

/**
 * productData/.../<product>/data.json
 * Also groups by image parent folders when data.json is present nearby.
 */
export function countProductFolders(files: FileList | File[]): number {
  const folders = new Set<string>();
  for (const file of listFiles(files)) {
    const parts = normalizePath(file.webkitRelativePath).split("/");
    if (file.name === "data.json" && parts.length >= 2) {
      folders.add(parts.slice(0, -1).join("/"));
    }
  }
  return folders.size;
}

/** blogPosts/<slug>/data.json or data_<lang>.json */
export function countBlogPostFolders(files: FileList | File[]): number {
  const slugs = new Set<string>();
  for (const file of listFiles(files)) {
    const parts = normalizePath(file.webkitRelativePath).split("/");
    if (parts.length < 3) continue;
    const slug = parts[1];
    if (!slug || slug.startsWith(".")) continue;
    if (
      file.name === "data.json" ||
      /^data_[a-z0-9-]+\.json$/i.test(file.name)
    ) {
      slugs.add(slug);
    }
  }
  return slugs.size;
}

export async function countOfficialImportSelection(
  files: FileList | File[] | null | undefined,
  kind: OfficialImportSelectionKind,
): Promise<number> {
  if (
    !files ||
    (Array.isArray(files) ? files.length === 0 : files.length === 0)
  ) {
    return 0;
  }

  switch (kind) {
    case "singlePack":
      return countSinglePack(files);
    case "jsonArray":
      return countJsonArrayItems(files);
    case "seoPages":
      return countSeoPageEntries(files);
    case "menus":
      return countMenuLanguages(files);
    case "brandFolders":
      return countBrandFolders(files);
    case "productFolders":
      return countProductFolders(files);
    case "blogPostFolders":
      return countBlogPostFolders(files);
    default:
      return 0;
  }
}
