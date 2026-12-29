import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const I18N_ROOT = join(dirname(fileURLToPath(import.meta.url)));

export type MessageCatalogGroup = {
  name: string;
  dir: string;
  /** Compared against this file (must exist in dir). */
  canonical: string;
};

/** Locale JSON trees that must share the same key set within each folder. */
export const MESSAGE_CATALOG_GROUPS: MessageCatalogGroup[] = [
  {
    name: "shop",
    dir: join(I18N_ROOT, "locales/frontend/default/shop"),
    canonical: "en.json",
  },
  {
    name: "bill",
    dir: join(I18N_ROOT, "locales/frontend/default/bill"),
    canonical: "en.json",
  },
  {
    name: "admin",
    dir: join(I18N_ROOT, "locales/admin"),
    canonical: "en.json",
  },
  {
    name: "login",
    dir: join(I18N_ROOT, "login/locales"),
    canonical: "en.json",
  },
  {
    name: "address",
    dir: join(I18N_ROOT, "locales/address"),
    canonical: "en.json",
  },
  {
    name: "order-status",
    dir: join(I18N_ROOT, "locales/order-status"),
    canonical: "en.json",
  },
  {
    name: "return-status",
    dir: join(I18N_ROOT, "locales/return-status"),
    canonical: "en.json",
  },
];

export function flattenMessageKeys(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return prefix ? [prefix] : [];
  }
  const keys: string[] = [];
  for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child && typeof child === "object" && !Array.isArray(child)) {
      keys.push(...flattenMessageKeys(child, path));
    } else {
      keys.push(path);
    }
  }
  return keys;
}

export function diffMessageKeys(
  canonical: Iterable<string>,
  other: Iterable<string>,
): { missing: string[]; extra: string[] } {
  const want = new Set(canonical);
  const have = new Set(other);
  return {
    missing: [...want].filter((key) => !have.has(key)).sort(),
    extra: [...have].filter((key) => !want.has(key)).sort(),
  };
}

export function loadCatalogJsonFiles(dir: string): Record<string, string[]> {
  const files = readdirSync(dir).filter((name) => name.endsWith(".json"));
  const maps: Record<string, string[]> = {};
  for (const file of files) {
    const parsed = JSON.parse(readFileSync(join(dir, file), "utf8")) as unknown;
    maps[file] = flattenMessageKeys(parsed).sort();
  }
  return maps;
}
