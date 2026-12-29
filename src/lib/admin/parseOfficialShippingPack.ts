export type OfficialShippingTemplateRow = {
  name?: string;
  description?: string;
  type?: "fixed" | "quantity_based" | "weight";
  isActive?: boolean;
  config?: unknown;
  skus?: string[];
};

export type OfficialPickupPointRow = {
  name?: string;
  code?: string;
  phone?: string;
  country?: string;
  province?: string;
  city?: string;
  district?: string;
  addressLine1?: string;
  addressLine2?: string;
  postalCode?: string;
  businessHours?: string;
  instructions?: string;
  isActive?: boolean;
  sortOrder?: number;
};

export type OfficialShippingPack = {
  templates: OfficialShippingTemplateRow[];
  pickupEnabled: boolean;
  pickupPoints: OfficialPickupPointRow[];
};

const EMPTY_PACK: OfficialShippingPack = {
  templates: [],
  pickupEnabled: false,
  pickupPoints: [],
};

/** Keep string SKUs only; trim and drop empties. */
export function normalizeOfficialSkus(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const skus: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    const sku = item.trim();
    if (!sku || seen.has(sku)) continue;
    seen.add(sku);
    skus.push(sku);
  }
  return skus;
}

function asTemplateRows(value: unknown): OfficialShippingTemplateRow[] {
  if (!Array.isArray(value)) return [];
  const rows: OfficialShippingTemplateRow[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const row = item as OfficialShippingTemplateRow;
    rows.push({ ...row, skus: normalizeOfficialSkus(row.skus) });
  }
  return rows;
}

function asPickupRows(value: unknown): OfficialPickupPointRow[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is OfficialPickupPointRow =>
      !!item && typeof item === "object" && !Array.isArray(item),
  );
}

export function isOfficialShippingPack(
  data: unknown,
): data is Record<string, unknown> & { templates: unknown[] } {
  return (
    !!data &&
    typeof data === "object" &&
    !Array.isArray(data) &&
    Array.isArray((data as { templates?: unknown }).templates)
  );
}

/** Official shipping pack: `{ templates, pickupPoints }`. */
export function parseOfficialShippingPack(data: unknown): OfficialShippingPack {
  if (!isOfficialShippingPack(data)) return EMPTY_PACK;
  const row = data as Record<string, unknown>;
  return {
    templates: asTemplateRows(row.templates),
    pickupEnabled: row.pickupEnabled === true,
    pickupPoints: asPickupRows(row.pickupPoints),
  };
}

export function officialShippingPackSelectionCount(data: unknown): number {
  const pack = parseOfficialShippingPack(data);
  return pack.templates.length + pack.pickupPoints.length;
}
