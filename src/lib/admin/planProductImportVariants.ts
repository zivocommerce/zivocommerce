export type StoreImportVariant = {
  id: string;
  sku: string;
  productSlug: string;
  variantName: string | null;
  price: number;
  stock: number;
  attributes: unknown;
  imageKeys: string[];
  soldIndividually: boolean;
  outOfStockReason: string | null;
  outOfStockMessage: Record<string, string> | null;
  externalLink: string | null;
  isActive: boolean;
};

export type PackedImportVariant = {
  sku: string;
  price: unknown;
  salePrice?: Record<string, number | string>;
  stock?: number;
  soldIndividually?: boolean;
  attributes: string;
  imageKeys: string[];
  externalLink?: string;
  outOfStockMessage?: Record<string, string> | null;
};

export type PlannedImportVariant = {
  id?: string;
  sku: string;
  variantName?: string;
  price: string;
  stock: number;
  soldIndividually: boolean;
  attributes: string;
  imageKeys: string[];
  isActive: boolean;
  externalLink?: string;
  outOfStockReason?: string | null;
  outOfStockMessage?: Record<string, string> | null;
  salePrice?: number;
  fromPack: boolean;
};

export class ProductSkuConflictError extends Error {
  sku: string;
  ownerSlug: string;

  constructor(sku: string, ownerSlug: string) {
    super(`SKU ${sku} already belongs to ${ownerSlug}`);
    this.name = "ProductSkuConflictError";
    this.sku = sku;
    this.ownerSlug = ownerSlug;
  }
}

function packPriceJson(price: unknown, currency: string): string {
  if (price && typeof price === "object" && !Array.isArray(price)) {
    return JSON.stringify(price);
  }
  return JSON.stringify({ [currency]: price ?? "" });
}

function packSalePrice(
  salePrice: Record<string, number | string> | undefined,
  currency: string,
): number | undefined {
  const value = Number(salePrice?.[currency]);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

function storePriceJson(price: number, currency: string): string {
  return JSON.stringify({ [currency]: String(price) });
}

/** Match pack SKUs to store variants, keep extra store SKUs, and reject foreign SKUs. */
export function planProductImportVariants(params: {
  slug: string;
  currency: string;
  overwriteStock: boolean;
  packVariants: PackedImportVariant[];
  storeVariants: StoreImportVariant[];
  skuOwners: ReadonlyMap<string, string>;
}): PlannedImportVariant[] {
  const storeBySku = new Map(
    params.storeVariants.map((variant) => [variant.sku, variant]),
  );
  const planned: PlannedImportVariant[] = [];
  const seenPackSkus = new Set<string>();

  for (const pack of params.packVariants) {
    const sku = pack.sku.trim();
    if (!sku || seenPackSkus.has(sku)) continue;
    seenPackSkus.add(sku);

    const owner = params.skuOwners.get(sku);
    if (owner && owner !== params.slug) {
      throw new ProductSkuConflictError(sku, owner);
    }

    const current = storeBySku.get(sku);
    planned.push({
      id: current?.id,
      sku,
      variantName: current?.variantName ?? undefined,
      price: packPriceJson(pack.price, params.currency),
      stock:
        current && !params.overwriteStock
          ? current.stock
          : (pack.stock ?? current?.stock ?? 0),
      soldIndividually: pack.soldIndividually === true,
      attributes: pack.attributes,
      imageKeys:
        pack.imageKeys.length > 0 ? pack.imageKeys : (current?.imageKeys ?? []),
      isActive: true,
      externalLink: pack.externalLink,
      outOfStockReason: current?.outOfStockReason,
      outOfStockMessage:
        pack.outOfStockMessage ?? current?.outOfStockMessage ?? null,
      salePrice: packSalePrice(pack.salePrice, params.currency),
      fromPack: true,
    });
  }

  for (const current of params.storeVariants) {
    if (seenPackSkus.has(current.sku)) continue;
    planned.push({
      id: current.id,
      sku: current.sku,
      variantName: current.variantName ?? undefined,
      price: storePriceJson(current.price, params.currency),
      stock: current.stock,
      soldIndividually: current.soldIndividually,
      attributes: JSON.stringify(current.attributes ?? {}),
      imageKeys: current.imageKeys,
      isActive: current.isActive,
      externalLink: current.externalLink ?? undefined,
      outOfStockReason: current.outOfStockReason,
      outOfStockMessage: current.outOfStockMessage,
      fromPack: false,
    });
  }

  return planned;
}
