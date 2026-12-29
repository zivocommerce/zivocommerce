import { resolveLocalizedRecord } from "@/i18n/locales";

type SelectableVariant = {
  id: string;
  attributes: unknown;
};

export function resolveVariantSelection<T extends SelectableVariant>(
  variants: T[],
  requested: Record<string, string>,
  lang: string,
): { attributes: Record<string, string>; variant: T | null } {
  if (requested.__variantId) {
    const variant =
      variants.find((item) => item.id === requested.__variantId) ?? null;
    return { attributes: requested, variant };
  }

  const localized = variants.map((variant) => ({
    variant,
    attrs: resolveLocalizedRecord(variant.attributes, lang),
  }));
  const keys: string[] = [];
  for (const row of localized) {
    for (const [key, value] of Object.entries(row.attrs)) {
      if (!value || keys.includes(key)) continue;
      keys.push(key);
    }
  }

  const chosen: Record<string, string> = {};
  for (const key of keys) {
    const available = localized.filter((row) =>
      Object.entries(chosen).every(
        ([prev, value]) => row.attrs[prev] === value,
      ),
    );
    const preferred = requested[key];
    const match = preferred
      ? available.find((row) => row.attrs[key] === preferred)
      : undefined;
    const pick = match ?? available[0];
    if (!pick?.attrs[key]) break;
    chosen[key] = pick.attrs[key];
  }

  const variant =
    localized.find((row) => keys.every((key) => row.attrs[key] === chosen[key]))
      ?.variant ?? null;

  return { attributes: chosen, variant };
}
