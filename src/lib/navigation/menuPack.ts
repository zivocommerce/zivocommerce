import { getInstalledLanguageCodes } from "@/i18n/localeRegistry";
import { parseHeaderMenu, type MenuNode } from "./headerMenu";

export type ParsedMenuLanguage = {
  language: string;
  items: MenuNode[];
};

export type MenuPackError =
  | { code: "invalid" }
  | { code: "empty" }
  | { code: "badLanguage"; language: string }
  | { code: "badTree"; language: string };

/** `data.json` shape: `{ itemsByLanguage: { en: MenuNode[], ... } }`. */
export function parseMenuPack(
  raw: unknown,
  options?: { includeLanguage?: (language: string) => boolean },
):
  | {
      ok: true;
      languages: ParsedMenuLanguage[];
      skippedLanguages: number;
    }
  | { ok: false; error: MenuPackError } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, error: { code: "invalid" } };
  }
  const map = (raw as { itemsByLanguage?: unknown }).itemsByLanguage;
  if (!map || typeof map !== "object" || Array.isArray(map)) {
    return { ok: false, error: { code: "invalid" } };
  }

  const includeLanguage = options?.includeLanguage;
  const installed = new Set(getInstalledLanguageCodes());
  const languages: ParsedMenuLanguage[] = [];
  let skippedLanguages = 0;
  for (const [language, items] of Object.entries(map)) {
    if (includeLanguage && !includeLanguage(language)) {
      if (Array.isArray(items) && items.length > 0) skippedLanguages += 1;
      continue;
    }
    if (!installed.has(language)) {
      return { ok: false, error: { code: "badLanguage", language } };
    }
    const parsed = parseHeaderMenu(items);
    if (!parsed) {
      return { ok: false, error: { code: "badTree", language } };
    }
    if (parsed.length === 0) continue;
    languages.push({ language, items: parsed });
  }

  if (languages.length === 0 && skippedLanguages === 0) {
    return { ok: false, error: { code: "empty" } };
  }
  return { ok: true, languages, skippedLanguages };
}

/** Unique picture paths in a menu tree. */
export function collectMenuImageKeys(nodes: MenuNode[]): string[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  const visit = (node: MenuNode) => {
    const key = node.imageKey?.trim() ?? "";
    if (key && !seen.has(key)) {
      seen.add(key);
      keys.push(key);
    }
    node.children.forEach(visit);
  };
  nodes.forEach(visit);
  return keys;
}

/** `brandsData/<slug>/...` points at a brand logo already imported with the brand. */
export function brandSlugFromMenuImageKey(imageKey: string): string | null {
  const parts = imageKey.replace(/\\/g, "/").split("/").filter(Boolean);
  if (parts[0] !== "brandsData") return null;
  const slug = parts[1]?.trim() ?? "";
  if (!slug || slug === "img" || slug.includes("..")) return null;
  return slug;
}

export function rewriteMenuImageKeys(
  nodes: MenuNode[],
  resolved: ReadonlyMap<string, string>,
): MenuNode[] {
  return nodes.map((node) => {
    const key = node.imageKey?.trim() ?? "";
    const imageKey =
      key && resolved.has(key) ? (resolved.get(key) ?? null) : node.imageKey;
    return {
      ...node,
      imageKey,
      children: rewriteMenuImageKeys(node.children, resolved),
    };
  });
}
