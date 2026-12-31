import {
  isEnabledImportLanguage,
  isKnownImportLanguageCode,
  omitDisabledLanguageKeys,
} from "@/lib/i18n/enabledImportLanguages";

export type LocalizedImportValue = Record<string, unknown>;

function parseLocalizedRecord(value: unknown): LocalizedImportValue {
  if (value == null) return {};
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return {};
    try {
      return parseLocalizedRecord(JSON.parse(trimmed));
    } catch {
      return {};
    }
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    return { ...(value as LocalizedImportValue) };
  }
  return {};
}

function hasLocalizedValue(value: unknown): boolean {
  if (value == null) return false;
  if (typeof value === "string") return value.trim().length > 0;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "object") return Object.keys(value).length > 0;
  return true;
}

/** Fill enabled language keys that the stored record does not already have. */
export function mergeMissingLocalizedLanguages(
  existing: unknown,
  incoming: unknown,
  allowed: ReadonlySet<string>,
): { value: LocalizedImportValue | null; changed: boolean } {
  const current = parseLocalizedRecord(existing);
  const filteredIncoming = omitDisabledLanguageKeys(incoming, allowed);
  const nextIncoming = parseLocalizedRecord(filteredIncoming);
  let changed = false;

  for (const [key, child] of Object.entries(nextIncoming)) {
    if (!isKnownImportLanguageCode(key)) continue;
    if (!isEnabledImportLanguage(key, allowed)) continue;
    if (hasLocalizedValue(current[key])) continue;
    if (!hasLocalizedValue(child)) continue;
    current[key] = child;
    changed = true;
  }

  return {
    value: Object.keys(current).length > 0 ? current : null,
    changed,
  };
}

export function stringifyLocalizedRecord(
  value: LocalizedImportValue | null | undefined,
): string | null {
  if (!value || Object.keys(value).length === 0) return null;
  return JSON.stringify(value);
}

/** Overwrite enabled language keys from the pack and keep every other stored language. */
export function overlayLocalizedLanguages(
  existing: unknown,
  incoming: unknown,
  allowed: ReadonlySet<string>,
): { value: LocalizedImportValue | null; changed: boolean } {
  const current = parseLocalizedRecord(existing);
  const filteredIncoming = omitDisabledLanguageKeys(incoming, allowed);
  const nextIncoming = parseLocalizedRecord(filteredIncoming);
  let changed = false;

  for (const [key, child] of Object.entries(nextIncoming)) {
    if (!isKnownImportLanguageCode(key)) continue;
    if (!isEnabledImportLanguage(key, allowed)) continue;
    if (!hasLocalizedValue(child)) continue;
    if (JSON.stringify(current[key]) === JSON.stringify(child)) continue;
    current[key] = child;
    changed = true;
  }

  return {
    value: Object.keys(current).length > 0 ? current : null,
    changed,
  };
}

export function overlayLocalizedFields<K extends string>(
  existing: Partial<Record<K, unknown>>,
  incoming: Partial<Record<K, unknown>>,
  fields: readonly K[],
  allowed: ReadonlySet<string>,
): { values: Record<K, LocalizedImportValue | null>; changed: boolean } {
  const values = {} as Record<K, LocalizedImportValue | null>;
  let changed = false;
  for (const field of fields) {
    const merged = overlayLocalizedLanguages(
      existing[field],
      incoming[field],
      allowed,
    );
    values[field] = merged.value;
    if (merged.changed) changed = true;
  }
  return { values, changed };
}

export function fillMissingLocalizedFields<K extends string>(
  existing: Partial<Record<K, unknown>>,
  incoming: Partial<Record<K, unknown>>,
  fields: readonly K[],
  allowed: ReadonlySet<string>,
): { values: Record<K, LocalizedImportValue | null>; changed: boolean } {
  const values = {} as Record<K, LocalizedImportValue | null>;
  let changed = false;
  for (const field of fields) {
    const merged = mergeMissingLocalizedLanguages(
      existing[field],
      incoming[field],
      allowed,
    );
    values[field] = merged.value;
    if (merged.changed) changed = true;
  }
  return { values, changed };
}
